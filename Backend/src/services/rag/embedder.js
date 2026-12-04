/**
 * embedder.js — Singleton wrapper for Xenova/all-MiniLM-L6-v2.
 *
 * The pipeline is loaded ONCE when the server starts (via warmUp()).
 * Subsequent calls reuse the cached pipeline — no re-download, no re-parse.
 *
 * Output: 384-dim L2-normalised float32 arrays, ready for cosine similarity.
 *
 * Tokenisation note: all-MiniLM-L6-v2 has a 256-token context window.
 * Characters-to-tokens ratio ≈ 4 chars / token (English prose).
 * CHUNK_SIZE=400 chars ≈ 100 tokens — safely within the model limit.
 */

import { env as xenovaEnv, pipeline } from '@xenova/transformers';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

/* ── Xenova config ────────────────────────────────────────────────────────── */

// Allow remote model downloads; set to false to force cached-only in prod.
xenovaEnv.allowRemoteModels = true;

// Cache models inside node_modules cache dir (persists across restarts).
// Override via XENOVA_CACHE_DIR env if you want a different location.
if (process.env.XENOVA_CACHE_DIR) {
  xenovaEnv.cacheDir = process.env.XENOVA_CACHE_DIR;
}

/* ── Module-level singleton ───────────────────────────────────────────────── */

/** @type {import('@xenova/transformers').FeatureExtractionPipeline | null} */
let _pipe = null;
let _loading = false;
/** @type {Promise<void> | null} */
let _loadPromise = null;

/**
 * Get (or create) the singleton pipeline.
 * Thread-safe: concurrent callers await the same promise.
 * @returns {Promise<import('@xenova/transformers').FeatureExtractionPipeline>}
 */
async function getPipeline() {
  if (_pipe) return _pipe;
  if (_loadPromise) return _loadPromise.then(() => _pipe);

  _loading = true;
  _loadPromise = (async () => {
    logger.info(`[Embedder] Loading model: ${env.EMBEDDING_MODEL} …`);
    const start = Date.now();
    _pipe = await pipeline('feature-extraction', env.EMBEDDING_MODEL, {
      quantized: true, // Use int8 quantised model (~22 MB) — saves RAM
    });
    logger.info(`[Embedder] Model ready in ${Date.now() - start} ms`);
    _loading = false;
  })();

  return _loadPromise.then(() => _pipe);
}

/* ── Public API ───────────────────────────────────────────────────────────── */

/**
 * Warm-up: download/load the model at server start so the first real
 * request isn't penalised.
 * Safe to call multiple times — no-op after first load.
 */
export async function warmUp() {
  if (_pipe || _loading) return;
  await getPipeline();
}

/**
 * Embed a single text string.
 * @param {string} text
 * @returns {Promise<number[]>} 384-dim normalised float array
 */
export async function embedText(text) {
  const pipe = await getPipeline();
  const output = await pipe(text, { pooling: 'mean', normalize: true });
  // output.data is a Float32Array; convert to plain JS array for MongoDB
  return Array.from(output.data);
}

/**
 * Embed an array of texts in batches to bound memory usage.
 * @param {string[]} texts
 * @param {number} [batchSize=16]
 * @returns {Promise<number[][]>} array of 384-dim normalised float arrays
 */
export async function embedBatch(texts, batchSize = 16) {
  const pipe = await getPipeline();
  const results = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    // Process each text in the batch concurrently within the batch window
    const batchResults = await Promise.all(
      batch.map((t) => pipe(t, { pooling: 'mean', normalize: true }))
    );
    for (const output of batchResults) {
      results.push(Array.from(output.data));
    }
    logger.debug(`[Embedder] Embedded ${Math.min(i + batchSize, texts.length)}/${texts.length}`);
  }

  return results;
}
