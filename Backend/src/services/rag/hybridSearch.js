/**
 * hybridSearch.js — Parallel vector + BM25 search with Reciprocal Rank Fusion.
 *
 * Strategy:
 *   1. Run vector search and keyword search in parallel (k=20 each)
 *   2. Merge results with RRF (k=60 constant, standard in literature)
 *   3. Return top RETRIEVAL_TOP_K (default 10) unique chunks
 *   4. If filtered results < MIN_RESULTS (3), auto-retry without metadata filters
 *
 * RRF score formula: sum over lists of 1 / (rank + k)
 *   where k=60 (reduces sensitivity to rank 1 dominance)
 */

import { vectorSearch, keywordSearch } from './vectorStore.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { applyPersonalizationBoost, buildUserContext } from '../personalization.js';

const RRF_K = 60;          // Standard RRF constant
const SEARCH_K = 20;       // Candidates fetched from each source
const MIN_RESULTS = 3;     // Auto-widen filters below this threshold

/**
 * Reciprocal Rank Fusion over multiple ranked lists.
 *
 * @param {Array<Array<{chunk: object, score: number}>>} rankedLists
 *   Each inner array is a ranked list (rank 0 = best).
 * @returns {Array<{chunk: object, rrf: number}>}
 *   Merged list sorted by descending RRF score, deduplicated by chunk _id.
 */
export function reciprocalRankFusion(rankedLists) {
  /** @type {Map<string, {chunk: object, rrf: number}>} */
  const scores = new Map();

  for (const list of rankedLists) {
    list.forEach(({ chunk }, rank) => {
      const id = String(chunk._id);
      const contribution = 1 / (rank + RRF_K);
      if (scores.has(id)) {
        scores.get(id).rrf += contribution;
      } else {
        scores.set(id, { chunk, rrf: contribution });
      }
    });
  }

  return [...scores.values()].sort((a, b) => b.rrf - a.rrf);
}

/**
 * Run hybrid search: vector + keyword in parallel, merged with RRF and optional soft personalization boost.
 *
 * @param {object} params
 * @param {number[]} params.embedding  Query embedding vector
 * @param {string}   params.query      Raw query text for keyword search
 * @param {object}   [params.filters]  Metadata filters { company, role, sourceType, … }
 * @param {number}   [params.topK]     Number of results to return
 * @param {object}   [params.user]     User profile or context for soft personalization boost
 * @param {object}   [params.personalizationOptions] { userContext, weights }
 * @returns {Promise<Array<{chunk: object, rrf: number, boostedRrf?: number}>>}
 */
export async function hybridSearch({
  embedding,
  query,
  filters = {},
  topK = env.RETRIEVAL_TOP_K,
  user = null,
  personalizationOptions = null,
}) {
  const hasFilters = Object.keys(filters).length > 0;

  /**
   * Inner search with a given filter set.
   */
  async function runWithFilters(f) {
    const [vectorResults, keywordResults] = await Promise.all([
      vectorSearch({ embedding, filters: f, k: SEARCH_K }).catch((err) => {
        logger.warn(`[HybridSearch] Vector search error: ${err.message}`);
        return [];
      }),
      keywordSearch({ query, filters: f, k: SEARCH_K }).catch((err) => {
        logger.warn(`[HybridSearch] Keyword search error: ${err.message}`);
        return [];
      }),
    ]);

    logger.debug(
      `[HybridSearch] vector=${vectorResults.length} keyword=${keywordResults.length} filters=${JSON.stringify(f)}`
    );

    let fused = reciprocalRankFusion([vectorResults, keywordResults]);

    // Apply soft personalization boost if user profile or context provided
    const userContext = personalizationOptions?.userContext || (user ? buildUserContext(user) : null);
    if (userContext) {
      fused = applyPersonalizationBoost(fused, userContext, personalizationOptions?.weights);
    }

    return fused.slice(0, topK);
  }

  // First attempt: with provided filters
  let merged = await runWithFilters(filters);

  // Auto-widen: if filtered results are too sparse, retry without filters
  if (merged.length < MIN_RESULTS && hasFilters) {
    logger.info(
      `[HybridSearch] Only ${merged.length} results with filters, retrying without filters…`
    );
    merged = await runWithFilters({});
  }

  logger.debug(`[HybridSearch] Final: ${merged.length} chunks`);
  return merged;
}

