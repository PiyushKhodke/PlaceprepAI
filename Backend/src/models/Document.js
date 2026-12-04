/**
 * Document.js — A knowledge-base document ingested into the system.
 * Tracks provenance metadata used to filter and cite retrieved chunks.
 */

import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    sourceType: {
      type: String,
      enum: ['aptitude', 'interview_experience', 'hr_questions', 'resume_guide', 'dsa', 'cs_fundamentals'],
      required: true,
    },
    company: { type: String, trim: true, default: '' },
    role: { type: String, trim: true, default: '' },
    topic: { type: String, trim: true, default: '' },
    year: { type: Number, default: null },
    originalFileName: { type: String, default: '' },
    /** Reference to the user who uploaded it (admin) */
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    /** Processing state */
    status: {
      type: String,
      enum: ['pending', 'processing', 'indexed', 'failed'],
      default: 'pending',
    },
    /** Total chunks created during ingestion */
    chunkCount: { type: Number, default: 0 },
    /** Ingestion error message if status=failed */
    errorMessage: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

documentSchema.index({ sourceType: 1, company: 1, role: 1 });
documentSchema.index({ status: 1 });

const Document = mongoose.model('Document', documentSchema);
export default Document;
