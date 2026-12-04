/**
 * Chunk.js — A text chunk with its 384-dim embedding, stored in MongoDB.
 * The `embedding` field uses Atlas Vector Search (cosine similarity).
 *
 * Atlas Vector Search index JSON is in /server/docs/atlas-indexes.md
 */

import mongoose from 'mongoose';
import { env } from '../config/env.js';

const chunkSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    /**
     * 384-dimensional embedding vector (Xenova/all-MiniLM-L6-v2).
     * Stored as a flat array of Numbers so Atlas Vector Search can index it.
     */
    embedding: {
      type: [Number],
      validate: {
        validator: (v) => v.length === env.EMBEDDING_DIM,
        message: `Embedding must be ${env.EMBEDDING_DIM}-dimensional`,
      },
      select: false, // Exclude by default to save bandwidth
    },
    /** Provenance metadata (denormalized from the parent Document) */
    metadata: {
      company: { type: String, default: '' },
      role: { type: String, default: '' },
      topic: { type: String, default: '' },
      year: { type: Number, default: null },
      sourceType: { type: String, default: '' },
      title: { type: String, default: '' },
    },
    chunkIndex: { type: Number, required: true },
    /** Flagged for admin review (repeatedly in downvoted answers) */
    flagged: { type: Boolean, default: false },
    flagCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

// Text index for BM25 search (Atlas Search uses a separate index definition)
chunkSchema.index({ text: 'text' });
// Metadata filters used in hybrid search
chunkSchema.index({ 'metadata.company': 1, 'metadata.role': 1, 'metadata.sourceType': 1 });
chunkSchema.index({ documentId: 1, chunkIndex: 1 });
chunkSchema.index({ flagged: 1 });

const Chunk = mongoose.model('Chunk', chunkSchema);
export default Chunk;
