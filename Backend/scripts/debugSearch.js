/**
 * debugSearch.js — Debug script for testing hybrid search.
 *
 * Usage:
 *   node scripts/debugSearch.js "tcs technical interview questions"
 *   node scripts/debugSearch.js "operating system deadlock" --k 3
 *
 * Prints top-k vector hits and top-k BM25 hits with scores and metadata.
 */

import 'dotenv/config';
import { connectDB } from '../src/config/db.js';
import { warmUp, embedText } from '../src/services/rag/embedder.js';
import { vectorSearch, keywordSearch } from '../src/services/rag/vectorStore.js';
import { logger } from '../src/utils/logger.js';
import mongoose from 'mongoose';

const query = process.argv[2];
const kArg  = process.argv.indexOf('--k');
const k = kArg !== -1 ? parseInt(process.argv[kArg + 1], 10) : 5;

if (!query) {
  console.error('Usage: node scripts/debugSearch.js "<query>" [--k <number>]');
  process.exit(1);
}

function printResults(label, results) {
  console.log(`\n${'═'.repeat(70)}`);
  console.log(`  ${label} (top ${results.length})`);
  console.log('═'.repeat(70));

  if (results.length === 0) {
    console.log('  No results found.');
    return;
  }

  results.forEach((r, i) => {
    const m = r.chunk.metadata || {};
    const score = typeof r.score === 'number' ? r.score.toFixed(4) : '?';
    console.log(`\n  [${i + 1}] Score: ${score}`);
    console.log(`       sourceType : ${m.sourceType || '—'}`);
    console.log(`       company    : ${m.company || '—'}`);
    console.log(`       role       : ${m.role || '—'}`);
    console.log(`       topic      : ${m.topic || '—'}`);
    console.log(`       year       : ${m.year || '—'}`);
    console.log(`       title      : ${m.title || '—'}`);
    console.log(`       chunkIndex : ${r.chunk.chunkIndex}`);
    console.log(`       text snippet:`);
    const snippet = (r.chunk.text || '').replace(/\n/g, ' ').slice(0, 200);
    console.log(`         "${snippet}${snippet.length >= 200 ? '…' : ''}"`);
  });
}

async function main() {
  console.log(`\n🔍 Debug Search — Query: "${query}" | k=${k} | backend=${process.env.VECTOR_BACKEND ?? 'memory'}\n`);

  await connectDB();

  // Load embedder
  console.log('Loading embedding model…');
  await warmUp();

  // Embed the query
  console.log('Embedding query…');
  const embedding = await embedText(query);
  console.log(`Embedding dim: ${embedding.length} ✓`);

  // Run both search types in parallel
  const [vectorResults, keywordResults] = await Promise.all([
    vectorSearch({ embedding, k }).catch((err) => {
      logger.error(`Vector search failed: ${err.message}`);
      return [];
    }),
    keywordSearch({ query, k }).catch((err) => {
      logger.error(`Keyword search failed: ${err.message}`);
      return [];
    }),
  ]);

  printResults('VECTOR SEARCH (cosine similarity)', vectorResults);
  printResults('KEYWORD SEARCH (BM25)', keywordResults);

  console.log('\n');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('[DebugSearch] Fatal:', err);
  process.exit(1);
});
