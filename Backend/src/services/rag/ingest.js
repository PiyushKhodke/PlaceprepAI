/**
 * ingest.js — Full ingestion pipeline for a single document.
 *
 * Pipeline:
 *   1. Extract text from file buffer (PDF / DOCX / TXT / MD / JSON)
 *   2. Clean text (control chars, collapsed whitespace, repeated headers)
 *   3. Split into overlapping chunks
 *   4. Embed chunks in batches
 *   5. Bulk-insert Chunk documents
 *   6. Update Document.status + chunkCount
 *
 * Returns: { documentId, chunksCreated, durationMs }
 *
 * Security: all user-supplied text is treated as untrusted. The raw text
 * is stored and embedded verbatim but is never executed or interpolated
 * into LLM prompts without the injection guard applied by the chat service.
 */

import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';
import Document from '../../models/Document.js';
import Chunk from '../../models/Chunk.js';
import { logger } from '../../utils/logger.js';
import { splitText } from './chunker.js';
import { embedBatch } from './embedder.js';

/* ── Text Extraction ──────────────────────────────────────────────────────── */

/**
 * Extract plain text from a file buffer.
 * @param {Buffer} buffer
 * @param {string} mimeType
 * @returns {Promise<string>}
 */
async function extractText(buffer, mimeType) {
  switch (mimeType) {
    case 'application/pdf': {
      const data = await pdfParse(buffer);
      return data.text;
    }
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    }
    case 'text/plain':
    case 'text/markdown':
      return buffer.toString('utf-8');
    case 'application/json': {
      const json = JSON.parse(buffer.toString('utf-8'));
      // Flatten JSON to string: stringify with indent so keys become searchable
      return typeof json === 'string' ? json : JSON.stringify(json, null, 2);
    }
    default:
      throw new Error(`Unsupported MIME type for text extraction: ${mimeType}`);
  }
}

/* ── Text Cleaning ────────────────────────────────────────────────────────── */

/**
 * Clean extracted text before chunking.
 *   • Strip C0/C1 control characters (except \n, \r, \t)
 *   • Collapse 3+ consecutive newlines to 2
 *   • Collapse runs of spaces/tabs to a single space per line
 *   • Remove common repeated PDF header/footer patterns (page numbers, URLs)
 * @param {string} raw
 * @returns {string}
 */
function cleanText(raw) {
  return raw
    // Strip control chars (keep \n \r \t)
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Normalise Windows line endings
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Collapse runs of spaces/tabs within a line
    .replace(/[ \t]+/g, ' ')
    // Trim trailing whitespace on each line
    .replace(/ +$/gm, '')
    // Collapse 3+ blank lines to 2
    .replace(/\n{3,}/g, '\n\n')
    // Remove lone page-number lines (e.g. "Page 1 of 10", "- 3 -")
    .replace(/^[ \t]*[-–]?\s*[Pp]age\s+\d+(\s+of\s+\d+)?\s*[-–]?[ \t]*$/gm, '')
    // Remove lines that are just a number (PDF page footers)
    .replace(/^\s*\d{1,4}\s*$/gm, '')
    .trim();
}

/* ── Main Ingestion Pipeline ──────────────────────────────────────────────── */

/**
 * @typedef {Object} IngestResult
 * @property {string}  documentId
 * @property {number}  chunksCreated
 * @property {number}  durationMs
 */

/**
 * Ingest a document: extract → clean → chunk → embed → store.
 *
 * @param {object}  params
 * @param {string}  params.documentId  Existing Document._id (status=pending|failed)
 * @param {Buffer}  params.buffer      File content buffer
 * @param {string}  params.mimeType    MIME type string
 * @param {object}  params.metadata    { company, role, topic, year, sourceType, title }
 * @returns {Promise<IngestResult>}
 */
export async function ingestDocument({ documentId, buffer, mimeType, metadata }) {
  const start = Date.now();
  logger.info(`[Ingest] Starting ingestion for document ${documentId}`);

  // Mark processing
  await Document.findByIdAndUpdate(documentId, { status: 'processing' });

  try {
    /* Step 1 — Extract */
    const raw = await extractText(buffer, mimeType);
    logger.debug(`[Ingest] Extracted ${raw.length} chars from ${mimeType}`);

    /* Step 2 — Clean */
    const cleaned = cleanText(raw);
    logger.debug(`[Ingest] Cleaned text: ${cleaned.length} chars`);

    if (cleaned.length < 10) {
      throw new Error('Extracted text is too short — possibly an empty or scanned PDF.');
    }

    /* Step 3 — Chunk */
    const chunkTexts = await splitText(cleaned);
    logger.info(`[Ingest] Split into ${chunkTexts.length} chunks`);

    /* Step 4 — Embed (in batches to bound memory) */
    const embeddings = await embedBatch(chunkTexts);

    /* Step 5 — Bulk insert chunks */
    const chunkDocs = chunkTexts.map((text, idx) => ({
      documentId,
      text,
      embedding: embeddings[idx],
      metadata: {
        company: metadata.company ?? '',
        role: metadata.role ?? '',
        topic: metadata.topic ?? '',
        year: metadata.year ?? null,
        sourceType: metadata.sourceType ?? '',
        title: metadata.title ?? '',
      },
      chunkIndex: idx,
    }));

    // Remove existing chunks for this doc (idempotent re-ingestion)
    await Chunk.deleteMany({ documentId });
    await Chunk.insertMany(chunkDocs, { ordered: false });

    /* Step 6 — Update Document to ready */
    await Document.findByIdAndUpdate(documentId, {
      status: 'indexed',
      chunkCount: chunkTexts.length,
      errorMessage: '',
    });

    const durationMs = Date.now() - start;
    logger.info(
      `[Ingest] ✓ Document ${documentId} — ${chunkTexts.length} chunks in ${durationMs} ms`
    );

    return { documentId: String(documentId), chunksCreated: chunkTexts.length, durationMs };
  } catch (err) {
    // Mark as failed and bubble up
    await Document.findByIdAndUpdate(documentId, {
      status: 'failed',
      errorMessage: err.message,
    });
    logger.error(`[Ingest] ✗ Document ${documentId} failed: ${err.message}`);
    throw err;
  }
}
