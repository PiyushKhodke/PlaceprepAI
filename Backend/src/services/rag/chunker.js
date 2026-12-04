/**
 * chunker.js — RecursiveCharacterTextSplitter wrapper.
 *
 * Character-to-token ratio:
 *   English prose averages ~4 characters/token for BPE tokenisers.
 *   all-MiniLM-L6-v2 uses WordPiece which is similar.
 *   CHUNK_SIZE is configured in *characters* (not tokens).
 *   Default 400 chars ≈ 100 tokens → well inside the 256-token context limit.
 *   Set CHUNK_SIZE to ~1600 if you want ≈ 400 token chunks.
 *
 * Override via env vars CHUNK_SIZE and CHUNK_OVERLAP.
 */

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { env } from '../../config/env.js';

/**
 * Split plain text into overlapping chunks.
 *
 * @param {string} text          Clean plain text to split
 * @param {object} [overrides]
 * @param {number} [overrides.chunkSize]    Override CHUNK_SIZE env
 * @param {number} [overrides.chunkOverlap] Override CHUNK_OVERLAP env
 * @returns {Promise<string[]>}  Array of chunk strings
 */
export async function splitText(text, overrides = {}) {
  const chunkSize = overrides.chunkSize ?? env.CHUNK_SIZE;
  const chunkOverlap = overrides.chunkOverlap ?? env.CHUNK_OVERLAP;

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap,
    // Separators tried in order: paragraph → line → sentence → space → char
    separators: ['\n\n', '\n', '. ', '? ', '! ', ' ', ''],
  });

  const chunks = await splitter.splitText(text);

  // Filter out empty or whitespace-only chunks that the splitter may emit
  return chunks.filter((c) => c.trim().length > 0);
}
