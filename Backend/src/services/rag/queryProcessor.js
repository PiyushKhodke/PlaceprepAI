/**
 * queryProcessor.js — LLM-based query understanding for RAG routing.
 *
 * Makes ONE LLM call (JSON mode) to extract:
 *   { intent, company, role, topic, sourceType }
 *
 * Retries once on Zod parse failure, then falls back to safe defaults.
 *
 * Intent values:
 *   company_prep    → company-specific interview prep
 *   aptitude        → quantitative/reasoning questions
 *   cs_fundamentals → OS, DBMS, CN, OOP theory
 *   hr              → HR and behavioural questions
 *   resume          → resume tips, review
 *   general         → catch-all, no strong filter
 *
 * Security note:
 *   The raw query is embedded in a prompt but the result is only used
 *   for metadata filtering — the LLM output is never executed or echoed
 *   back to users without sanitisation.
 */

import { z } from 'zod';
import { generate } from '../llm/llmProvider.js';
import { logger } from '../../utils/logger.js';

/* ── Zod schema for LLM output ────────────────────────────────────────────── */

const INTENTS = ['company_prep', 'aptitude', 'cs_fundamentals', 'hr', 'resume', 'general'];
const SOURCE_TYPES = [
  'interview_experience',
  'aptitude',
  'hr_questions',
  'resume_guide',
  'dsa',
  'cs_fundamentals',
  '',
];

export const QueryAnalysisSchema = z.object({
  intent: z.enum(INTENTS).default('general'),
  company: z.string().trim().max(100).optional().default(''),
  role: z.string().trim().max(100).optional().default(''),
  topic: z.string().trim().max(100).optional().default(''),
  sourceType: z
    .string()
    .refine((v) => SOURCE_TYPES.includes(v), { message: 'Invalid sourceType' })
    .default(''),
});

/** Safe default when analysis fails */
const DEFAULT_ANALYSIS = {
  intent: 'general',
  company: '',
  role: '',
  topic: '',
  sourceType: '',
};

/* ── System prompt ────────────────────────────────────────────────────────── */

const SYSTEM_PROMPT = `You are a query classifier for a campus placement preparation assistant.
Analyze the user's query and return ONLY a JSON object with these fields:
- intent: one of [company_prep, aptitude, cs_fundamentals, hr, resume, general]
- company: company name if mentioned (e.g. "TCS", "Infosys", "Amazon"), else ""
- role: job role if mentioned (e.g. "SDE", "Data Analyst"), else ""
- topic: specific topic if clear (e.g. "deadlock", "linked list", "percentages"), else ""
- sourceType: most relevant source type from [interview_experience, aptitude, hr_questions, resume_guide, dsa, cs_fundamentals], else ""

Rules:
- Never include explanatory text — JSON only.
- If the query mentions a company name, set intent to "company_prep".
- If the query is about maths/reasoning puzzles, set intent to "aptitude".
- If the query is about OS, DBMS, networking, OOP, algorithms, set intent to "cs_fundamentals".
- If the query is about "tell me about yourself", conflicts, strengths/weaknesses, set intent to "hr".
- If the query is about resume, CV, ATS, set intent to "resume".`;

/* ── Processor ────────────────────────────────────────────────────────────── */

/**
 * Analyse a query to extract routing metadata.
 *
 * @param {string} query
 * @returns {Promise<{intent: string, company: string, role: string, topic: string, sourceType: string}>}
 */
export async function analyseQuery(query) {
  // Normalise: lowercase, collapse whitespace, trim
  const normalised = query.toLowerCase().replace(/\s+/g, ' ').trim();

  const userMessage = {
    role: 'user',
    content: `Classify this query: "${normalised}"`,
  };

  // Attempt 1
  let raw;
  try {
    raw = await generate({
      system: SYSTEM_PROMPT,
      messages: [userMessage],
      temperature: 0.0,
      json: true,
    });

    const parsed = QueryAnalysisSchema.parse(JSON.parse(raw));
    logger.debug(`[QueryProcessor] Analysis: ${JSON.stringify(parsed)}`);
    return parsed;
  } catch (err) {
    // Attempt 2 (one retry with a stricter nudge)
    logger.warn(`[QueryProcessor] Parse failed on attempt 1 (${err.message}), retrying…`);
    try {
      raw = await generate({
        system: SYSTEM_PROMPT,
        messages: [
          userMessage,
          {
            role: 'assistant',
            content: raw ?? '{}',
          },
          {
            role: 'user',
            content: 'That was invalid JSON. Return ONLY a valid JSON object with the 5 fields.',
          },
        ],
        temperature: 0.0,
        json: true,
      });

      const parsed = QueryAnalysisSchema.parse(JSON.parse(raw));
      logger.debug(`[QueryProcessor] Analysis (retry): ${JSON.stringify(parsed)}`);
      return parsed;
    } catch (err2) {
      // Safe fallback — do not crash retrieval
      logger.warn(`[QueryProcessor] Analysis failed after retry, using defaults: ${err2.message}`);
      return DEFAULT_ANALYSIS;
    }
  }
}

/**
 * Convert a QueryAnalysis to metadata filter for vector/keyword search.
 * Only non-empty fields become filters.
 * @param {object} analysis
 * @returns {object}
 */
export function analysisToFilters(analysis) {
  const filters = {};
  if (analysis.company) filters.company = analysis.company;
  if (analysis.role)    filters.role    = analysis.role;
  if (analysis.sourceType) filters.sourceType = analysis.sourceType;
  return filters;
}
