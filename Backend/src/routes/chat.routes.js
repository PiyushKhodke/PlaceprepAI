/**
 * chat.routes.js — Endpoints for multi-turn chat, SSE streaming, quiz generation,
 * quiz submission, and feedback loop under /api/v1/chat.
 */

import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { llmLimiter } from '../middleware/rateLimit.js';
import {
  getSessions,
  createSession,
  getSessionById,
  deleteSession,
  sendMessage,
  streamMessage,
  generateQuiz,
  submitQuiz,
  feedbackHandler,
  createSessionSchema,
  messageSchema,
  generateQuizSchema,
  submitQuizSchema,
  feedbackSchema,
} from '../controllers/chat.controller.js';

const router = Router();

// All chat routes require authentication
router.use(protect);

/* ── Sessions ── */
router.get('/sessions', getSessions);
router.post('/sessions', validate(createSessionSchema, 'body'), createSession);
router.get('/sessions/:id', getSessionById);
router.delete('/sessions/:id', deleteSession);

/* ── Messaging (RAG) ── */
router.post('/sessions/:id/message', llmLimiter, validate(messageSchema, 'body'), sendMessage);
router.post('/sessions/:id/stream', llmLimiter, streamMessage);

/* ── Quiz Generation & Submission ── */
router.post('/sessions/:id/quiz/generate', llmLimiter, validate(generateQuizSchema, 'body'), generateQuiz);
router.post('/quiz/submit', validate(submitQuizSchema, 'body'), submitQuiz);

/* ── Feedback & Quality Loop ── */
router.post('/feedback', validate(feedbackSchema, 'body'), feedbackHandler);

export default router;
