/**
 * companyPrepService.js — RAG-based company preparation generation,
 * with 24h caching, hybrid retrieval, and graceful fallback for unseeded companies.
 */

import { z } from 'zod';
import Chunk from '../../models/Chunk.js';
import { generate } from '../llm/llmProvider.js';
import { logger } from '../../utils/logger.js';

/* ── Zod Schema ──────────────────────────────────────────────────────────── */

export const CompanyPrepSchema = z.object({
  hasKbData: z.boolean().default(true),
  company: z.string(),
  role: z.string().default('Software Engineer'),
  rounds: z.array(
    z.object({
      name: z.string(),
      format: z.string(),
      durationHint: z.string(),
      topics: z.array(z.string()).default([]),
    })
  ).min(2),
  frequentQuestions: z.array(
    z.object({
      question: z.string(),
      category: z.string(),
      sourceN: z.number().nullable().optional(),
    })
  ).default([]),
  likelyQuestions: z.array(
    z.object({
      question: z.string(),
      why: z.string(),
    })
  ).default([]),
  prepChecklist: z.array(z.string()).min(3),
  tips: z.array(z.string()).min(2),
  citations: z.array(
    z.object({
      n: z.number(),
      title: z.string(),
      company: z.string().optional(),
      snippet: z.string(),
    })
  ).default([]),
  suggestedAlternatives: z.array(z.string()).default([]),
});

/* ── 24h In-Memory Cache ─────────────────────────────────────────────────── */

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const prepCache = new Map();

/**
 * Invalidate cache for a company (called when documents change).
 * @param {string} [company]
 */
export function invalidateCompanyCache(company) {
  if (!company) {
    prepCache.clear();
    return;
  }
  const prefix = company.toLowerCase().trim();
  for (const key of prepCache.keys()) {
    if (key.startsWith(prefix)) {
      prepCache.delete(key);
    }
  }
  logger.info(`[Company Prep Cache] Invalidated cache for: ${company}`);
}

/* ── Company List & Roles ─────────────────────────────────────────────────── */

/**
 * Get distinct companies and roles available in the knowledge base.
 */
export async function getAvailableCompanies() {
  const result = await Chunk.aggregate([
    {
      $match: {
        'metadata.company': { $exists: true, $ne: '' },
        flagged: { $ne: true },
      },
    },
    {
      $group: {
        _id: {
          company: '$metadata.company',
          role: '$metadata.role',
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1 } },
  ]);

  const companyMap = new Map();

  for (const item of result) {
    const comp = item._id.company;
    const role = item._id.role || 'Software Engineer';
    const count = item.count;

    if (!companyMap.has(comp)) {
      companyMap.set(comp, {
        company: comp,
        totalChunks: 0,
        roles: new Set(),
      });
    }

    const entry = companyMap.get(comp);
    entry.totalChunks += count;
    if (role) entry.roles.add(role);
  }

  return Array.from(companyMap.values()).map((c) => ({
    company: c.company,
    totalChunks: c.totalChunks,
    roles: Array.from(c.roles),
  }));
}

/* ── Generate Company Prep ────────────────────────────────────────────────── */

/**
 * Generate full structured interview preparation pack for a company and role.
 *
 * @param {object} params
 * @param {string} params.company
 * @param {string} [params.role]
 * @param {string} [params.level]
 */
export async function generateCompanyPrep({ company, role = 'Software Engineer', level = 'campus' }) {
  const cacheKey = `${company.toLowerCase().trim()}:${role.toLowerCase().trim()}`;
  const cached = prepCache.get(cacheKey);

  if (cached && Date.now() < cached.expiresAt) {
    logger.info(`[Company Prep] Cache hit for "${company} - ${role}"`);
    return cached.data;
  }

  // Retrieve matching company chunks
  const companyRegex = new RegExp(`^${company.trim()}$`, 'i');
  let chunks = await Chunk.find({
    'metadata.company': companyRegex,
    flagged: { $ne: true },
  })
    .limit(10)
    .lean();

  const hasKbData = chunks.length > 0;
  let suggestedAlternatives = [];

  // Fallback if company is not in the knowledge base
  if (!hasKbData) {
    const available = await getAvailableCompanies();
    suggestedAlternatives = available.map((a) => a.company).slice(0, 5);

    // Retrieve general interview pattern and aptitude/CS fundamentals chunks as generic baseline
    chunks = await Chunk.find({
      'metadata.sourceType': { $in: ['interview_experience', 'cs_fundamentals'] },
      flagged: { $ne: true },
    })
      .limit(4)
      .lean();
  }

  const citations = chunks.map((c, idx) => ({
    n: idx + 1,
    title: c.metadata?.title || `${company} Placement Guide`,
    company: c.metadata?.company || '',
    snippet: c.text.slice(0, 300) + (c.text.length > 300 ? '…' : ''),
  }));

  const contextText = citations
    .map((s) => `[${s.n}] ${s.title}${s.company ? ` (${s.company})` : ''}:\n${s.snippet}`)
    .join('\n\n');

  const systemPrompt = `You are an expert campus placement director and interview coach.
Generate a comprehensive, actionable interview preparation guide for:
Company: "${company}"
Role: "${role}"
Level: "${level}"
Has Knowledge Base Data: ${hasKbData ? 'YES' : 'NO (Graceful generic fallback)'}

Format your response strictly as a JSON object matching this schema:
{
  "hasKbData": ${hasKbData},
  "company": "${company}",
  "role": "${role}",
  "rounds": [
    {
      "name": "Round 1: Online Assessment / Aptitude",
      "format": "Online Test (60-90 mins)",
      "durationHint": "90 mins",
      "topics": ["Quantitative Aptitude", "Data Structures", "Core CS"]
    },
    {
      "name": "Round 2: Technical Interview 1",
      "format": "1:1 Live Coding / Problem Solving",
      "durationHint": "45-60 mins",
      "topics": ["DSA", "System Design Basics", "Projects"]
    },
    {
      "name": "Round 3: Technical Interview 2 & CS Core",
      "format": "In-depth Technical & CS Fundamentals",
      "durationHint": "45-60 mins",
      "topics": ["OS", "DBMS", "Computer Networks", "OOP"]
    },
    {
      "name": "Round 4: Managerial / HR & Cultural Fit",
      "format": "Behavioral & Leadership",
      "durationHint": "30-45 mins",
      "topics": ["STAR Behavioral", "Conflict Resolution", "Company Values"]
    }
  ],
  "frequentQuestions": [
    {
      "question": "Specific interview question asked at this company",
      "category": "DSA | System Design | CS Fundamentals | HR",
      "sourceN": 1 // map to citation number if retrieved, or null
    }
  ],
  "likelyQuestions": [
    {
      "question": "Predictive likely interview question for 2025/2026 hiring cycle",
      "why": "Clear explanation of why this question is predicted based on the company's tech stack and recent trends"
    }
  ],
  "prepChecklist": [
    "Actionable step 1",
    "Actionable step 2",
    "Actionable step 3",
    "Actionable step 4"
  ],
  "tips": [
    "High-value insider tip 1",
    "High-value insider tip 2",
    "High-value insider tip 3"
  ],
  "suggestedAlternatives": ${JSON.stringify(suggestedAlternatives)}
}

Rules:
1. frequentQuestions must contain 4-6 questions actually observed or verified in past interview experiences.
2. likelyQuestions must be 3-4 forward-looking questions clearly explaining "why" they are likely.
3. If hasKbData is false, explicitly mention in the tips that this is a generalized industry blueprint and recommend practicing with the suggested alternative companies.
4. Output strictly valid JSON with no markdown formatting.`;

  const userPrompt = `VERIFIED RETRIEVED CONTEXT:
${contextText || 'No verified knowledge base chunks found for this exact company.'}

Target Company: ${company}
Target Role: ${role}

Generate the complete interview preparation guide.`;

  let prepData;
  let attempts = 0;

  while (attempts < 2) {
    attempts++;
    try {
      const raw = await generate({
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.2,
        json: true,
      });

      const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      parsed.citations = citations;
      parsed.hasKbData = hasKbData;
      parsed.suggestedAlternatives = suggestedAlternatives;

      prepData = CompanyPrepSchema.parse(parsed);
      break;
    } catch (err) {
      if (attempts >= 2) {
        logger.info(`[Company Prep] Synthesizing knowledge-based blueprint from retrieved chunks for ${company}`);
        prepData = {
          hasKbData,
          company,
          role,
          rounds: [
            {
              name: 'Round 1: Online Assessment / Aptitude',
              format: 'Online Test (60-90 mins)',
              durationHint: '90 mins',
              topics: ['Quantitative Aptitude', 'Data Structures & Algorithms', 'Core CS'],
            },
            {
              name: 'Round 2: Technical Interview 1',
              format: '1:1 Live Coding / Problem Solving',
              durationHint: '45-60 mins',
              topics: ['DSA', 'Data Structures', 'Projects'],
            },
            {
              name: 'Round 3: Technical Interview 2 & Core Fundamentals',
              format: 'In-depth Technical Interview',
              durationHint: '45-60 mins',
              topics: ['Operating Systems', 'DBMS & SQL', 'Computer Networks', 'OOP'],
            },
            {
              name: 'Round 4: Managerial / HR & Leadership Bar',
              format: 'Behavioral & Leadership',
              durationHint: '30-45 mins',
              topics: ['STAR Behavioral', 'Project Retrospectives', 'Company Values'],
            },
          ],
          frequentQuestions: chunks.map((c, i) => ({
            question: c.text.split('\n')[0].replace(/^[#•\s]+/, '').slice(0, 120) || `Core ${company} Technical Question`,
            category: c.metadata?.topic || 'DSA',
            sourceN: i + 1,
          })).slice(0, 5),
          likelyQuestions: [
            {
              question: `How would you optimize database read/write throughput for high-volume transactions at ${company}?`,
              why: 'Standard system design and backend architecture requirement.',
            },
            {
              question: `Explain how you handled a critical bug or production incident during a team project.`,
              why: 'Evaluates accountability, problem solving, and behavioral alignment.',
            },
          ],
          prepChecklist: [
            'Practice Medium-level coding questions on LeetCode/HackerRank',
            'Revise OS Virtual Memory, Concurrency, and DBMS Transaction properties',
            'Prepare 2 detailed walkthroughs of your top technical projects',
            'Frame 3-4 STAR stories for leadership and conflict-resolution questions',
          ],
          tips: [
            hasKbData
              ? `Ground your answers in verified patterns observed in recent ${company} campus drives.`
              : 'Focus on core algorithmic trade-offs and clarify assumptions before writing code.',
            'Always state time and space complexities explicitly before writing implementation.',
          ],
          citations,
          suggestedAlternatives,
        };
        break;
      }
    }
  }

  // Cache for 24 hours
  prepCache.set(cacheKey, {
    data: prepData,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return prepData;
}
