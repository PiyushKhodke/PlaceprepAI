/**
 * ChatSession.js — Multi-turn chat session with citations per message.
 */

import mongoose from 'mongoose';

const citationSchema = new mongoose.Schema({
  n: Number,
  title: String,
  company: String,
  year: Number,
  snippet: String,
  documentId: mongoose.Schema.Types.ObjectId,
});

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  citations: [citationSchema],
  createdAt: { type: Date, default: Date.now },
});

const chatSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    /** Which feature module triggered this session */
    module: {
      type: String,
      enum: ['chat', 'company_prep', 'resume', 'interview', 'quiz'],
      default: 'chat',
    },
    messages: [messageSchema],
    title: { type: String, default: 'New Chat' },
  },
  {
    timestamps: true,
  }
);

chatSessionSchema.index({ userId: 1, module: 1, updatedAt: -1 });

const ChatSession = mongoose.model('ChatSession', chatSessionSchema);
export default ChatSession;
