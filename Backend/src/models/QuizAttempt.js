/**
 * QuizAttempt.js — A single quiz attempt on a topic.
 * Weak topics are derived from repeated low scores.
 */

import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  questionText: String,
  options: [String],
  correctIndex: Number,
  selectedIndex: { type: Number, default: null },
  isCorrect: { type: Boolean, default: false },
  explanation: { type: String, default: '' },
  chunkId: mongoose.Schema.Types.ObjectId,
});

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    topic: { type: String, required: true },
    questions: [questionSchema],
    score: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    percentScore: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

quizAttemptSchema.index({ userId: 1, topic: 1, createdAt: -1 });

const QuizAttempt = mongoose.model('QuizAttempt', quizAttemptSchema);
export default QuizAttempt;
