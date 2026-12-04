/**
 * reranker.js — Pluggable chunk reranker.
 *
 * Two implementations:
 *   LLMReranker  — scores all chunks 0–10 in a single batched JSON call,
 *                  zod-validated, returns top N.
 *   NoopReranker — pass-through (identity), preserves RRF order.
 *
 * Selected by RERANKER env: 'llm' | 'none' (default: 'none' for local dev)
 *
 * Flagged chunks are excluded BEFORE reranking.
 */

import { z } from 'zod';
import { generate } from '../llm/llmProvider.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

/* ── Zod schema for LLM reranker output ──────────────────────────────────── */

const RerankItemSchema = z.object({
  index: z.number().int().min(0),
  score: z.number().min(0).max(10),
});

const RerankOutputSchema = z.object({
  scores: z.array(RerankItemSchema),
});

/* ── LLM Reranker ─────────────────────────────────────────────────────────── */

/**
 * Score chunks using a batched LLM call.
 * @param {string} query
 * @param {Array<{chunk: object, rrf: number}>} candidates
 * @param {number} topN
 * @returns {Promise<Array<{chunk: object, score: number}>>}
 */
async function llmRerank(query, candidates, topN) {
  if (candidates.length === 0) return [];

  // Build context snippets for the LLM (truncated to keep prompt small)
  const snippets = candidates.map((c, i) => {
    const text = (c.chunk.text ?? '').slice(0, 300).replace(/\n/g, ' ');
    return `[${i}] ${text}`;
  });

  const systemPrompt = `You are a relevance judge for a placement preparation assistant.
Given a user query and a list of text snippets (numbered [0], [1], …),
score each snippet's relevance to the query from 0 (irrelevant) to 10 (highly relevant).
Return ONLY a JSON object: {"scores": [{"index": 0, "score": 7}, ...]}.
Score ALL snippets. No explanations.`;

  const userContent = `Query: "${query}"\n\nSnippets:\n${snippets.join('\n')}`;

  let raw;
  let parsed;

  // Attempt 1
  try {
    raw = await generate({
      system: systemPrompt,
      messages: [{ role: 'user', content: userContent }],
      temperature: 0.0,
      json: true,
    });
    parsed = RerankOutputSchema.parse(JSON.parse(raw));
  } catch (err) {
    // Attempt 2 — retry once
    logger.warn(`[Reranker] LLM parse failed (${err.message}), retrying…`);
    try {
      raw = await generate({
        system: systemPrompt,
        messages: [
          { role: 'user', content: userContent },
          { role: 'assistant', content: raw ?? '{}' },
          { role: 'user', content: 'Invalid JSON. Return only: {"scores": [{"index": N, "score": N}]}' },
        ],
        temperature: 0.0,
        json: true,
      });
      parsed = RerankOutputSchema.parse(JSON.parse(raw));
    } catch (err2) {
      // Fallback: use RRF ordering with a synthetic score
      logger.warn(`[Reranker] LLM rerank failed after retry, using RRF order: ${err2.message}`);
      return candidates.slice(0, topN).map((c, i) => ({ chunk: c.chunk, score: 10 - i }));
    }
  }

  // Map scores back to chunks and sort descending
  const scored = parsed.scores
    .filter((s) => s.index >= 0 && s.index < candidates.length)
    .map((s) => ({ chunk: candidates[s.index].chunk, score: s.score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);

  return scored;
}

/* ── Noop Reranker ────────────────────────────────────────────────────────── */

/**
 * Pass-through: convert RRF-scored items to the reranker output format.
 */
function noopRerank(candidates, topN) {
  return candidates
    .slice(0, topN)
    .map((c, i) => ({ chunk: c.chunk, score: parseFloat((c.rrf * 100).toFixed(4)) }));
}

/* ── Public API ───────────────────────────────────────────────────────────── */

/**
 * Rerank retrieved chunks for a given query.
 * Automatically excludes flagged chunks before scoring.
 *
 * @param {string}  query
 * @param {Array<{chunk: object, rrf: number}>} candidates  RRF-merged chunks
 * @param {number}  [topN=5]
 * @returns {Promise<Array<{chunk: object, score: number}>>}
 */
export async function rerank(query, candidates, topN = env.RERANK_TOP_N) {
  // Security: exclude flagged chunks regardless of reranker choice
  const safe = candidates.filter((c) => !c.chunk.flagged);

  if (safe.length === 0) return [];

  const rerankerMode = process.env.RERANKER ?? 'none';

  if (rerankerMode === 'llm') {
    logger.debug(`[Reranker] LLM reranking ${safe.length} candidates → top ${topN}`);
    return llmRerank(query, safe, topN);
  }

  // Default: noop
  logger.debug(`[Reranker] Noop reranking ${safe.length} candidates → top ${topN}`);
  return noopRerank(safe, topN);
}
