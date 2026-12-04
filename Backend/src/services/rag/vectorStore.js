/**
 * vectorStore.js — Hybrid vector + keyword search abstraction.
 *
 * Two backends switched by env.VECTOR_BACKEND:
 *   'atlas'  → MongoDB Atlas Vector Search (cosine) + Atlas Search (BM25)
 *   'memory' → In-process cosine similarity + TF-IDF/BM25 approximation
 *              (suitable for local dev, no Atlas cluster needed)
 *
 * Public API:
 *   vectorSearch({ embedding, filters, k }) → [{ chunk, score }]
 *   keywordSearch({ query, filters, k })    → [{ chunk, score }]
 *
 * Filter shape (all optional):
 *   { company, role, topic, sourceType, year }
 */

import Chunk from '../../models/Chunk.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

/* ── Shared filter builder ────────────────────────────────────────────────── */

/**
 * Build a Mongoose filter object from search filter params.
 * Only sets keys that are non-empty.
 * @param {object} filters
 * @returns {object} Mongoose query object
 */
function buildMongoFilter(filters = {}) {
  const q = {};
  if (filters.company) q['metadata.company'] = filters.company;
  if (filters.role)    q['metadata.role']    = filters.role;
  if (filters.topic)   q['metadata.topic']   = filters.topic;
  if (filters.sourceType) q['metadata.sourceType'] = filters.sourceType;
  if (filters.year)    q['metadata.year']    = Number(filters.year);
  // Never return flagged chunks in retrieval
  q.flagged = { $ne: true };
  return q;
}

/* ══════════════════════════════════════════════════════════════════════════
   ATLAS BACKEND
   Requires:
     • Atlas Vector Search index on chunks.embedding (see docs/atlas-indexes.md)
     • Atlas Search index on text + metadata fields
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Atlas Vector Search (cosine similarity via $vectorSearch aggregation).
 */
async function atlasVectorSearch({ embedding, filters = {}, k = 10 }) {
  const filter = buildMongoFilter(filters);
  // Remove 'flagged' from pre-filter — Atlas vectorSearch uses its own filter
  const atlasFilter = { ...filter };

  const pipeline = [
    {
      $vectorSearch: {
        index: 'chunks_vector_index',          // Name of your Atlas Vector Search index
        path: 'embedding',
        queryVector: embedding,
        numCandidates: k * 10,                 // Over-fetch for accuracy
        limit: k,
        filter: atlasFilter,
      },
    },
    {
      $project: {
        _id: 1,
        documentId: 1,
        text: 1,
        metadata: 1,
        chunkIndex: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ];

  const docs = await Chunk.aggregate(pipeline);
  return docs.map((d) => ({ chunk: d, score: d.score }));
}

/**
 * Atlas Search (full-text BM25 via $search aggregation).
 */
async function atlasKeywordSearch({ query, filters = {}, k = 10 }) {
  const filter = buildMongoFilter(filters);
  const atlasFilter = { ...filter };

  // Build filter clauses for Atlas Search
  const mustClauses = [
    {
      text: {
        query,
        path: ['text', 'metadata.topic', 'metadata.company', 'metadata.role'],
        fuzzy: { maxEdits: 1 },
      },
    },
  ];

  // Translate MongoDB filter to Atlas Search filter (compound must)
  const filterClauses = [];
  if (atlasFilter['metadata.company']) {
    filterClauses.push({ equals: { path: 'metadata.company', value: atlasFilter['metadata.company'] } });
  }
  if (atlasFilter['metadata.role']) {
    filterClauses.push({ equals: { path: 'metadata.role', value: atlasFilter['metadata.role'] } });
  }
  if (atlasFilter['metadata.sourceType']) {
    filterClauses.push({ equals: { path: 'metadata.sourceType', value: atlasFilter['metadata.sourceType'] } });
  }

  const pipeline = [
    {
      $search: {
        index: 'chunks_text_index',            // Name of your Atlas Search index
        compound: {
          must: mustClauses,
          filter: filterClauses,
        },
      },
    },
    { $limit: k },
    {
      $project: {
        _id: 1,
        documentId: 1,
        text: 1,
        metadata: 1,
        chunkIndex: 1,
        score: { $meta: 'searchScore' },
      },
    },
  ];

  const docs = await Chunk.aggregate(pipeline);
  return docs.map((d) => ({ chunk: d, score: d.score }));
}

/* ══════════════════════════════════════════════════════════════════════════
   IN-MEMORY BACKEND (development / no Atlas)
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Cosine similarity between two equal-length arrays.
 * Assumes both are already L2-normalised (output of embedder) so dot product = cosine.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number} similarity in [-1, 1]
 */
function cosineSimilarity(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

/**
 * Approximate BM25 using TF × IDF with k1=1.5, b=0.75.
 * This is a single-document scorer (not corpus-level); good enough for debug/dev.
 * @param {string} query
 * @param {string} text
 * @returns {number}
 */
function bm25Score(query, text) {
  const k1 = 1.5;
  const b = 0.75;
  const avgDL = 400; // approximate average chunk length in chars

  const queryTerms = query.toLowerCase().split(/\s+/);
  const docTerms = text.toLowerCase().split(/\s+/);
  const dl = docTerms.length;

  const termFreq = {};
  for (const t of docTerms) termFreq[t] = (termFreq[t] || 0) + 1;

  let score = 0;
  for (const term of queryTerms) {
    const tf = termFreq[term] || 0;
    if (tf === 0) continue;
    // IDF approximation: treat corpus as having 1000 docs, half matching
    const idf = Math.log(1 + (1000 - 500 + 0.5) / (500 + 0.5));
    const numerator = tf * (k1 + 1);
    const denominator = tf + k1 * (1 - b + b * (dl / avgDL));
    score += idf * (numerator / denominator);
  }
  return score;
}

/**
 * In-memory vector search: load all chunks with embeddings, score by cosine.
 * Works on small KB (<5k chunks). For large KBs switch to Atlas.
 */
async function memoryVectorSearch({ embedding, filters = {}, k = 10 }) {
  const filter = buildMongoFilter(filters);
  // Must select embedding (excluded by default)
  const chunks = await Chunk.find(filter).select('+embedding').lean();

  const scored = chunks
    .filter((c) => c.embedding && c.embedding.length === env.EMBEDDING_DIM)
    .map((c) => ({ chunk: c, score: cosineSimilarity(embedding, c.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);

  return scored;
}

/**
 * In-memory keyword search: MongoDB text index with BM25-like re-ranking.
 */
async function memoryKeywordSearch({ query, filters = {}, k = 10 }) {
  const filter = { ...buildMongoFilter(filters), $text: { $search: query } };

  const chunks = await Chunk.find(filter, { score: { $meta: 'textScore' } })
    .sort({ score: { $meta: 'textScore' } })
    .limit(k * 2) // fetch 2× to allow BM25 re-rank
    .lean();

  // Re-rank with approximate BM25
  const rescored = chunks
    .map((c) => ({ chunk: c, score: bm25Score(query, c.text) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);

  return rescored;
}

/* ══════════════════════════════════════════════════════════════════════════
   DISPATCHER — switched by VECTOR_BACKEND env
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Vector (semantic) search.
 * @param {object} params
 * @param {number[]} params.embedding  Query embedding (384-dim)
 * @param {object}  [params.filters]  { company, role, topic, sourceType, year }
 * @param {number}  [params.k=10]     Number of results
 * @returns {Promise<Array<{chunk: object, score: number}>>}
 */
export async function vectorSearch({ embedding, filters = {}, k = env.RETRIEVAL_TOP_K }) {
  logger.debug(`[VectorStore] vectorSearch backend=${env.VECTOR_BACKEND} k=${k}`);
  if (env.VECTOR_BACKEND === 'atlas') {
    return atlasVectorSearch({ embedding, filters, k });
  }
  return memoryVectorSearch({ embedding, filters, k });
}

/**
 * Keyword (BM25 / full-text) search.
 * @param {object} params
 * @param {string} params.query
 * @param {object} [params.filters]
 * @param {number} [params.k=10]
 * @returns {Promise<Array<{chunk: object, score: number}>>}
 */
export async function keywordSearch({ query, filters = {}, k = env.RETRIEVAL_TOP_K }) {
  logger.debug(`[VectorStore] keywordSearch backend=${env.VECTOR_BACKEND} k=${k}`);
  if (env.VECTOR_BACKEND === 'atlas') {
    return atlasKeywordSearch({ query, filters, k });
  }
  return memoryKeywordSearch({ query, filters, k });
}
