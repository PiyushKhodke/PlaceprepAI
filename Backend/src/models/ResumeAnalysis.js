/**
 * ResumeAnalysis.js — Persisted result of a resume analysis run.
 */

import mongoose from 'mongoose';

const suggestionSchema = new mongoose.Schema(
  {
    section: { type: String, default: '' },
    issue: { type: String, default: '' },
    rewriteExample: { type: String, default: '' },
    sourceN: { type: Number, default: null },
  },
  { _id: false }
);

const retrievedSourceSchema = new mongoose.Schema(
  {
    n: { type: Number, default: null },
    chunkId: { type: mongoose.Schema.Types.ObjectId, ref: 'Chunk' },
    title: { type: String, default: '' },
    company: { type: String, default: '' },
    snippet: { type: String, default: '' },
  },
  { _id: false }
);

const resumeAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetRole: { type: String, default: '' },
    targetCompany: { type: String, default: '' },
    extractedText: { type: String, default: '' },
    originalFileName: { type: String, default: '' },

    /** Extracted entities (Regex + LLM) */
    entities: {
      contactInfo: {
        email: { type: String, default: '' },
        phone: { type: String, default: '' },
        links: [{ type: String }],
      },
      skills: [{ type: String }],
      education: [mongoose.Schema.Types.Mixed],
      projects: [mongoose.Schema.Types.Mixed],
      experience: [mongoose.Schema.Types.Mixed],
      certifications: [{ type: String }],
    },

    /** ATS scoring rubric breakdown (0-100 each or weighted sum) */
    atsScore: { type: Number, min: 0, max: 100, default: 0 },
    scoringBreakdown: {
      formatting: { type: Number, default: 0 },
      keywords: { type: Number, default: 0 },
      impact: { type: Number, default: 0 }, // quantification & action verbs
      structure: { type: Number, default: 0 },
      roleFit: { type: Number, default: 0 },
    },

    /** Deterministic calculated metrics */
    deterministicMetrics: {
      wordCount: { type: Number, default: 0 },
      bulletCount: { type: Number, default: 0 },
      quantifiedBulletRatio: { type: Number, default: 0 },
      sectionCount: { type: Number, default: 0 },
      actionVerbCount: { type: Number, default: 0 },
    },

    strengths: [{ type: String }],
    gaps: [{ type: String }],
    suggestions: [suggestionSchema],
    missingKeywords: [{ type: String }],
    retrievedSources: [retrievedSourceSchema],
  },
  {
    timestamps: true,
  }
);

resumeAnalysisSchema.index({ userId: 1, createdAt: -1 });

const ResumeAnalysis = mongoose.model('ResumeAnalysis', resumeAnalysisSchema);
export default ResumeAnalysis;
