/**
 * MockInterview.js — A full mock interview session with per-turn scoring,
 * adaptive follow-up, and final performance reporting.
 */

import mongoose from 'mongoose';

const turnSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    topic: { type: String, default: 'General' },
    questionType: { type: String, default: '' },
    answer: { type: String, default: '' },
    feedback: { type: String, default: '' },
    score: { type: Number, min: 0, max: 10, default: 0 },
    strengths: [{ type: String }],
    improvements: [{ type: String }],
    modelAnswerHint: { type: String, default: '' },
    sources: [
      {
        sourceN: Number,
        chunkId: mongoose.Schema.Types.ObjectId,
        title: String,
        company: String,
        snippet: String,
      },
    ],
    answeredAt: { type: Date },
  },
  { _id: true }
);

const mockInterviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    company: { type: String, default: 'General' },
    role: { type: String, default: 'Software Engineer' },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    numQuestions: { type: Number, default: 5 },
    focus: [{ type: String }],
    turns: [turnSchema],
    currentTurnIndex: { type: Number, default: 0 },
    overallScore: { type: Number, min: 0, max: 100, default: 0 },
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    topicScores: [{ topic: String, score: Number, total: Number }],
    improvementPlan: [{ type: String }],
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'abandoned'],
      default: 'in_progress',
    },
  },
  {
    timestamps: true,
  }
);

mockInterviewSchema.index({ userId: 1, status: 1, createdAt: -1 });

const MockInterview = mongoose.model('MockInterview', mockInterviewSchema);
export default MockInterview;
