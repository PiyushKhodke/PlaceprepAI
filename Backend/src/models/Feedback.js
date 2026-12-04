/**
 * Feedback.js — Thumbs up/down on any AI-generated answer.
 * Chunks appearing in many downvoted answers get flagged for review.
 */

import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    /** The chat message or API response being rated */
    messageId: { type: mongoose.Schema.Types.ObjectId, required: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatSession' },
    /** thumbs: 1 = up, -1 = down */
    rating: { type: Number, enum: [1, -1], required: true },
    comment: { type: String, default: '' },
    /** Chunk IDs that were cited in the rated answer */
    chunkIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Chunk' }],
    module: { type: String, default: 'chat' },
  },
  {
    timestamps: true,
  }
);

feedbackSchema.index({ chunkIds: 1 });
feedbackSchema.index({ userId: 1 });

const Feedback = mongoose.model('Feedback', feedbackSchema);
export default Feedback;
