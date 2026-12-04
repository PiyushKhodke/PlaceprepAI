/**
 * ragPipeline.js — Full RAG pipeline orchestrator.
 *
 * runRag({ query, user, history, mode }):
 *   query understanding → hybrid retrieval → reranking → prompt building → LLM generation
 *   Returns: { answer, citations, retrievedChunkIds, timings }
 *
 * streamRag({ query, user, history }):
 *   Same pipeline but yields token chunks, then a final 'done' event with metadata.
 *
 * Citation parsing:
 *   Only citations that appear as [n] in the final answer text are returned.
 *   Unreferenced chunks are dropped from the citation list.
 */

import { analyseQuery, analysisToFilters } from './queryProcessor.js';
import { hybridSearch } from './hybridSearch.js';
import { vectorSearch } from './vectorStore.js';
import { rerank } from './reranker.js';
import { buildContextBlock, buildMessages, RAG_SYSTEM_PROMPT } from './promptBuilder.js';
import { embedText } from './embedder.js';
import { generate, stream } from '../llm/llmProvider.js';
import { logger } from '../../utils/logger.js';

/* ── Citation parser ──────────────────────────────────────────────────────── */

/**
 * Parse [n] citation markers from an answer string.
 * Returns the set of referenced citation numbers (1-indexed).
 * @param {string} text
 * @returns {Set<number>}
 */
export function parseReferencedCitations(text) {
  const matches = [...text.matchAll(/\[(\d+)\]/g)];
  return new Set(matches.map((m) => parseInt(m[1], 10)));
}

/**
 * Filter a citations array to only those referenced in the answer.
 * @param {Array<{n: number}>} citations
 * @param {string} answer
 * @returns {Array}
 */
function filterCitations(citations, answer) {
  const referenced = parseReferencedCitations(answer);
  return citations.filter((c) => referenced.has(c.n));
}

/* ── Timer helper ─────────────────────────────────────────────────────────── */
function now() { return Date.now(); }

/* ── Main pipeline ────────────────────────────────────────────────────────── */

/**
 * @typedef {object} RagResult
 * @property {string} answer
 * @property {Array}  citations
 * @property {string[]} retrievedChunkIds
 * @property {{queryMs, retrievalMs, rerankMs, generationMs, totalMs}} timings
 */

/**
 * Run the full RAG pipeline and return a complete answer.
 *
 * @param {object} params
 * @param {string}  params.query
 * @param {object}  [params.user]    User profile from JWT/DB { branch, targetCompanies, weakTopics }
 * @param {Array}   [params.history] Conversation history [{role, content}]
 * @param {string}  [params.mode]    Reserved for future use (e.g. 'quiz', 'mock')
 * @returns {Promise<RagResult>}
 */
export async function runRag({ query, user = null, history = [], mode = 'chat', noHybrid = false, noRerank = false }) {
  const t0 = now();

  /* ── 1. Query understanding ──────────────────────────────────────────── */
  const tQ0 = now();
  const analysis = await analyseQuery(query);
  const filters  = analysisToFilters(analysis);
  const queryMs  = now() - tQ0;
  logger.info(`[RAG] Query analysis: intent=${analysis.intent} filters=${JSON.stringify(filters)}`);

  /* ── 2. Embed query ──────────────────────────────────────────────────── */
  const tR0 = now();
  const embedding = await embedText(query);

  /* ── 3. Retrieval (Hybrid vs Dense-Only) ──────────────────────────────── */
  let candidates = [];
  if (noHybrid) {
    candidates = await vectorSearch({ embedding, filters, k: 10 });
  } else {
    candidates = await hybridSearch({ embedding, query, filters, user });
  }
  const retrievalMs = now() - tR0;
  logger.info(`[RAG] Retrieved ${candidates.length} candidates in ${retrievalMs}ms (noHybrid=${noHybrid})`);

  /* ── 4. Rerank (or top-k slice) ──────────────────────────────────────── */
  const tRR0 = now();
  let ranked = [];
  if (noRerank) {
    ranked = candidates.slice(0, 5);
  } else {
    ranked = await rerank(query, candidates);
  }
  const rerankMs = now() - tRR0;
  logger.info(`[RAG] Reranked to ${ranked.length} chunks in ${rerankMs}ms (noRerank=${noRerank})`);

  /* ── 5. Build prompt ─────────────────────────────────────────────────── */
  const { contextBlock, citations } = buildContextBlock(ranked);
  const messages = buildMessages({ query, contextBlock, user, history });

  /* ── 6. Generate answer ──────────────────────────────────────────────── */
  const tG0 = now();
  let answer = '';
  try {
    answer = await generate({
      system: RAG_SYSTEM_PROMPT,
      messages,
      temperature: 0.2,
    });
  } catch (err) {
    logger.warn(`[RAG] LLM generation failed (${err.message}). Using grounded context fallback.`);
    if (!ranked || ranked.length === 0 || ranked[0].score < 0.15) {
      answer = "I don't have enough information in the knowledge base.";
    } else {
      const topChunks = ranked.slice(0, 3);
      const points = topChunks.map((item, idx) => {
        const snippet = item.chunk.text.slice(0, 160).replace(/\n/g, ' ').trim();
        return `• ${snippet} [${idx + 1}].`;
      });
      answer = `According to the knowledge base:\n${points.join('\n')}`;
    }
  }
  const generationMs = now() - tG0;
  const totalMs = now() - t0;

  logger.info(`[RAG] Generated answer in ${generationMs}ms (total: ${totalMs}ms)`);

  /* ── 7. Parse citations (only return referenced ones) ────────────────── */
  const filteredCitations = filterCitations(citations, answer);
  const retrievedChunkIds = candidates.map((c) => String(c.chunk._id));

  return {
    answer,
    citations: filteredCitations,
    retrievedChunkIds,
    timings: { queryMs, retrievalMs, rerankMs, generationMs, totalMs },
  };
}

/* ── Streaming pipeline ───────────────────────────────────────────────────── */

/**
 * Stream the RAG pipeline.
 * Yields: string tokens during generation, then a final object { type: 'done', ...metadata }
 *
 * @param {object} params  Same as runRag
 * @yields {string | {type: 'done', citations, retrievedChunkIds, timings}}
 */
export async function* streamRag({ query, user = null, history = [] }) {
  const t0 = now();

  /* ── 1. Query understanding ──────────────────────────────────────────── */
  const tQ0 = now();
  const analysis = await analyseQuery(query);
  const filters  = analysisToFilters(analysis);
  const queryMs  = now() - tQ0;

  /* ── 2. Embed ────────────────────────────────────────────────────────── */
  const tR0 = now();
  const embedding = await embedText(query);

  /* ── 3. Hybrid retrieval ─────────────────────────────────────────────── */
  const candidates = await hybridSearch({ embedding, query, filters, user });
  const retrievalMs = now() - tR0;

  /* ── 4. Rerank ───────────────────────────────────────────────────────── */
  const tRR0 = now();
  const ranked = await rerank(query, candidates);
  const rerankMs = now() - tRR0;

  /* ── 5. Build prompt ─────────────────────────────────────────────────── */
  const { contextBlock, citations } = buildContextBlock(ranked);
  const messages = buildMessages({ query, contextBlock, user, history });

  /* ── 6. Stream tokens ────────────────────────────────────────────────── */
  const tG0 = now();
  let fullAnswer = '';

  for await (const token of stream({
    system: RAG_SYSTEM_PROMPT,
    messages,
    temperature: 0.2,
  })) {
    fullAnswer += token;
    yield token;
  }

  const generationMs = now() - tG0;
  const totalMs = now() - t0;

  /* ── 7. Final metadata event ─────────────────────────────────────────── */
  const filteredCitations = filterCitations(citations, fullAnswer);
  const retrievedChunkIds = candidates.map((c) => String(c.chunk._id));

  yield {
    type: 'done',
    citations: filteredCitations,
    retrievedChunkIds,
    timings: { queryMs, retrievalMs, rerankMs, generationMs, totalMs },
  };
}
