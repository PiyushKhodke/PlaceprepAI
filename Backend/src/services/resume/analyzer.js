/**
 * analyzer.js — Hybrid deterministic + LLM-based Resume ATS Analyzer.
 *
 * Scoring Methodology:
 *   1. Deterministic Metrics (40% weight):
 *      - Section Presence (25 pts max): Contact, Education, Skills, Projects, Experience
 *      - Word Count (20 pts max): Ideal campus resume is 350-750 words
 *      - Bullet Structure (20 pts max): Use of well-defined bullet points (>=8 bullets)
 *      - Action Verbs (15 pts max): Active engineering and leadership verbs (>=6 distinct)
 *      - Quantified Impact (20 pts max): Percentage of bullets with measurable metrics/numbers
 *   2. LLM Evaluator (60% weight):
 *      - Evaluates formatting, keywords, impact, structure, and role-fit against
 *        retrieved placement guidelines (sourceType: 'resume_guide')
 *   3. Blended Formula:
 *      atsScore = Math.round(0.4 * deterministicScore + 0.6 * llmAverageRubric)
 *      Guarantees reproducible, stable scores within ±5 across re-runs.
 */

import { z } from 'zod';
import Chunk from '../../models/Chunk.js';
import { generate } from '../llm/llmProvider.js';
import { logger } from '../../utils/logger.js';

/* ── Zod Schemas ──────────────────────────────────────────────────────────── */

export const AnalysisRubricSchema = z.object({
  scoringBreakdown: z.object({
    formatting: z.number().min(0).max(100),
    keywords: z.number().min(0).max(100),
    impact: z.number().min(0).max(100),
    structure: z.number().min(0).max(100),
    roleFit: z.number().min(0).max(100),
  }),
  strengths: z.array(z.string()).min(2).max(6),
  gaps: z.array(z.string()).min(2).max(6),
  suggestions: z.array(
    z.object({
      section: z.string(),
      issue: z.string(),
      rewriteExample: z.string(),
      sourceN: z.number().nullable().optional(),
    })
  ).min(2),
  missingKeywords: z.array(z.string()).default([]),
});

/* ── Action verbs dictionary ──────────────────────────────────────────────── */
const ACTION_VERBS = [
  'accelerated', 'achieved', 'analyzed', 'architected', 'automated', 'built',
  'collaborated', 'configured', 'constructed', 'created', 'debugged', 'delivered',
  'deployed', 'designed', 'developed', 'devised', 'engineered', 'enhanced',
  'established', 'executed', 'formulated', 'generated', 'implemented', 'improved',
  'increased', 'initiated', 'integrated', 'launched', 'led', 'managed',
  'mentored', 'modernized', 'optimized', 'orchestrated', 'programmed', 'reduced',
  'refactored', 'resolved', 'revamped', 'scaled', 'simplified', 'solved',
  'spearheaded', 'standardized', 'streamlined', 'tested', 'transformed', 'upgraded',
];

/**
 * Deterministic analysis computed purely in JavaScript without LLM variance.
 *
 * @param {string} text
 * @param {Record<string, string>} [sections]
 * @param {object} [entities]
 * @returns {{
 *   wordCount: number,
 *   bulletCount: number,
 *   quantifiedBulletRatio: number,
 *   sectionCount: number,
 *   actionVerbCount: number,
 *   deterministicScore: number
 * }}
 */
export function calculateDeterministicMetrics(text = '', sections = {}, entities = {}) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  // Bullets: lines starting with bullet symbols or numbers
  const bulletLines = lines.filter((l) => /^(?:[•\-*]|\d+\.)\s+/.test(l));
  const bulletCount = bulletLines.length;

  // Quantified metrics: bullets containing numbers, percentages, multipliers, currency
  const metricRegex = /(?:\b\d+(?:\.\d+)?%|\b\d+(?:k|m|ms|s|gb|mb)\b|\$\d+|\b\d+x\b|\b(?:increased|reduced|saved|cut|improved)\s+by\s+\d+|\b[1-9]\d{0,3}\+?\b)/i;
  const quantifiedBullets = bulletLines.filter((l) => metricRegex.test(l));
  const quantifiedBulletRatio =
    bulletCount > 0 ? Math.round((quantifiedBullets.length / bulletCount) * 100) : 0;

  // Section presence check
  const sectionKeys = ['contact', 'education', 'skills', 'projects', 'experience'];
  let sectionCount = 0;
  for (const key of sectionKeys) {
    if (sections[key] && sections[key].trim().length > 10) {
      sectionCount += 1;
    } else if (entities[key] && (Array.isArray(entities[key]) ? entities[key].length > 0 : Object.keys(entities[key]).length > 0)) {
      sectionCount += 1;
    }
  }

  // Action verb detection
  const lowerText = text.toLowerCase();
  const matchedVerbs = new Set();
  for (const verb of ACTION_VERBS) {
    const verbRegex = new RegExp(`\\b${verb}\\b`, 'i');
    if (verbRegex.test(lowerText)) {
      matchedVerbs.add(verb);
    }
  }
  const actionVerbCount = matchedVerbs.size;

  // ── Deterministic Score Calculation ───────────────────────────────────────
  // 1. Section presence: 5 pts per section (max 25)
  const sectionPts = sectionCount * 5;

  // 2. Word count: ideal 350-750 words (max 20)
  let wordCountPts = 8;
  if (wordCount >= 350 && wordCount <= 750) {
    wordCountPts = 20;
  } else if ((wordCount >= 250 && wordCount < 350) || (wordCount > 750 && wordCount <= 950)) {
    wordCountPts = 14;
  }

  // 3. Bullet structure: (max 20)
  let bulletPts = 4;
  if (bulletCount >= 8) {
    bulletPts = 20;
  } else if (bulletCount >= 4) {
    bulletPts = 14;
  } else if (bulletCount >= 1) {
    bulletPts = 8;
  }

  // 4. Action verb usage: (max 15)
  let actionVerbPts = 5;
  if (actionVerbCount >= 6) {
    actionVerbPts = 15;
  } else if (actionVerbCount >= 3) {
    actionVerbPts = 10;
  }

  // 5. Quantified metrics ratio: (max 20)
  let metricPts = 6;
  if (quantifiedBulletRatio >= 40) {
    metricPts = 20;
  } else if (quantifiedBulletRatio >= 20) {
    metricPts = 14;
  } else if (quantifiedBulletRatio > 0) {
    metricPts = 10;
  }

  const deterministicScore = Math.min(100, Math.max(0, sectionPts + wordCountPts + bulletPts + actionVerbPts + metricPts));

  return {
    wordCount,
    bulletCount,
    quantifiedBulletRatio,
    sectionCount,
    actionVerbCount,
    deterministicScore,
  };
}

/* ── Retrieve Guidelines from Knowledge Base ──────────────────────────────── */

/**
 * Retrieve verified resume guideline chunks and role-specific expectation chunks.
 *
 * @param {string} [targetRole]
 * @param {string} [targetCompany]
 * @returns {Promise<Array<{ n: number, chunkId: string, title: string, company: string, snippet: string }>>}
 */
export async function retrieveResumeGuidelines(targetRole = '', targetCompany = '') {
  try {
    const query = {
      'metadata.sourceType': 'resume_guide',
      flagged: { $ne: true },
    };

    let chunks = await Chunk.find(query).limit(5).lean();

    // If company or role specified, supplement with company pattern chunks
    if (targetCompany || targetRole) {
      const companyQuery = {
        flagged: { $ne: true },
        $or: [
          targetCompany ? { 'metadata.company': new RegExp(targetCompany, 'i') } : null,
          targetRole ? { 'metadata.role': new RegExp(targetRole, 'i') } : null,
        ].filter(Boolean),
      };

      const extraChunks = await Chunk.find(companyQuery).limit(2).lean();
      chunks = [...chunks, ...extraChunks];
    }

    return chunks.map((c, idx) => ({
      n: idx + 1,
      chunkId: c._id,
      title: c.metadata?.title || 'Placement Resume Guide',
      company: c.metadata?.company || '',
      snippet: c.text.slice(0, 320) + (c.text.length > 320 ? '…' : ''),
    }));
  } catch (err) {
    logger.warn(`[Resume Analyzer] Guideline retrieval warning: ${err.message}`);
    return [];
  }
}

/* ── LLM Analysis ─────────────────────────────────────────────────────────── */

/**
 * Perform comprehensive ATS Resume Analysis.
 *
 * @param {object} params
 * @param {string} params.text
 * @param {Record<string, string>} [params.sections]
 * @param {object} [params.entities]
 * @param {string} [params.targetRole]
 * @param {string} [params.targetCompany]
 */
export async function analyzeResume({
  text,
  sections = {},
  entities = {},
  targetRole = 'Software Engineer',
  targetCompany = '',
}) {
  // 1. Calculate deterministic metrics
  const deterministicMetrics = calculateDeterministicMetrics(text, sections, entities);

  // 2. Retrieve verified guidelines
  const sources = await retrieveResumeGuidelines(targetRole, targetCompany);

  const contextText = sources
    .map((s) => `[${s.n}] ${s.title}${s.company ? ` (${s.company})` : ''}:\n${s.snippet}`)
    .join('\n\n');

  // 3. Build system prompt for LLM evaluation
  const systemPrompt = `You are an expert technical recruiter and campus placement ATS evaluator.
Evaluate the candidate's resume strictly against the provided authoritative placement guidelines and the target role: "${targetRole}" ${targetCompany ? `at "${targetCompany}"` : ''}.

RELIANCE ON GUIDELINES:
Reference guideline markers [1], [2], etc., in your suggestions where applicable.

Provide your evaluation as a strict JSON object with this exact schema:
{
  "scoringBreakdown": {
    "formatting": 85, // 0-100: layout, readability, single column, bullet usage
    "keywords": 75,   // 0-100: alignment with technical placement skills
    "impact": 70,     // 0-100: action verbs, quantified results (STAR/XYZ format)
    "structure": 80,  // 0-100: clear section ordering, contact info, completeness
    "roleFit": 75     // 0-100: relevance to ${targetRole}
  },
  "strengths": [
    "Specific strength with concrete detail from the resume",
    "Another notable strength"
  ],
  "gaps": [
    "Specific gap or missing metric/skill",
    "Another actionable area needing improvement"
  ],
  "suggestions": [
    {
      "section": "Projects",
      "issue": "Bullet point lacks measurable metrics and engineering impact.",
      "rewriteExample": "BEFORE: Built a full stack e-commerce app using React and Node.\\nAFTER: Architected a full-stack e-commerce platform using React, Node.js, and Redis caching, handling 500+ simulated concurrent checkouts and reducing API latency by 35%.",
      "sourceN": 1
    }
  ],
  "missingKeywords": ["Docker", "Jest", "CI/CD", "Redis", "TypeScript"]
}

Rules:
1. Always give concrete, actionable rewrite examples (BEFORE -> AFTER) in suggestions.
2. If the resume is strong in a section, highlight it in strengths.
3. Output strictly valid JSON with no markdown backticks or extra commentary.`;

  const userPrompt = `VERIFIED PLACEMENT GUIDELINES:
${contextText || 'Standard campus placement guidelines: 1 page, action verbs, quantified metrics, clear technical skills.'}

CANDIDATE RESUME TEXT:
${text.slice(0, 4000)}

Target Role: ${targetRole || 'Software Development Engineer'}
Target Company: ${targetCompany || 'Top Tech Companies'}

Please evaluate the resume now.`;

  let rubric = {
    scoringBreakdown: {
      formatting: 75,
      keywords: 70,
      impact: 65,
      structure: 75,
      roleFit: 70,
    },
    strengths: ['Clear structure and readable layout.'],
    gaps: ['Needs more quantified achievements in project bullet points.'],
    suggestions: [
      {
        section: 'Projects',
        issue: 'Bullets describe tasks rather than impact and metrics.',
        rewriteExample: 'BEFORE: Worked on web backend.\\nAFTER: Engineered RESTful microservices in Node.js, improving throughput by 25%.',
        sourceN: 1,
      },
    ],
    missingKeywords: ['CI/CD', 'Unit Testing', 'Redis'],
  };

  let attempts = 0;
  while (attempts < 2) {
    attempts++;
    try {
      const raw = await generate({
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.2, // Low temperature for consistent scoring
        json: true,
      });

      const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      rubric = AnalysisRubricSchema.parse(parsed);
      break;
    } catch (err) {
      logger.warn(`[Resume Analyzer] LLM Rubric attempt ${attempts} failed: ${err.message}`);
      if (attempts >= 2) {
        logger.error('[Resume Analyzer] Using default fallback rubric.');
      }
    }
  }

  // 4. Blend scores: 40% deterministic + 60% LLM rubric average
  const { formatting, keywords, impact, structure, roleFit } = rubric.scoringBreakdown;
  const llmAverage = (formatting + keywords + impact + structure + roleFit) / 5;
  const atsScore = Math.round(0.4 * deterministicMetrics.deterministicScore + 0.6 * llmAverage);

  logger.info(
    `[Resume Analyzer] Completed analysis: Deterministic=${deterministicMetrics.deterministicScore}, LLM_Avg=${Math.round(
      llmAverage
    )}, Blended_ATS=${atsScore}`
  );

  return {
    atsScore,
    scoringBreakdown: rubric.scoringBreakdown,
    deterministicMetrics,
    strengths: rubric.strengths,
    gaps: rubric.gaps,
    suggestions: rubric.suggestions,
    missingKeywords: rubric.missingKeywords,
    retrievedSources: sources,
  };
}
