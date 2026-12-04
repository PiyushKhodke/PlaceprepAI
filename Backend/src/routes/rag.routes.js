/**
 * rag.routes.js — RAG ask endpoints under /api/v1/rag
 * Both routes require authentication.
 * Streaming endpoint uses the llmLimiter (stricter rate limit).
 */

import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { llmLimiter } from '../middleware/rateLimit.js';
import { askHandler, askStreamHandler, askSchema } from '../controllers/rag.controller.js';

const router = Router();

router.use(protect); // All RAG routes require authentication

/**
 * @route   POST /api/v1/rag/ask
 * @desc    Ask a question — returns full JSON answer with citations
 * @access  Private (authenticated users)
 */
router.post(
  '/ask',
  llmLimiter,
  validate(askSchema, 'body'),
  askHandler
);

/**
 * @route   POST /api/v1/rag/ask/stream
 * @desc    Ask a question — streams answer as Server-Sent Events
 * @access  Private (authenticated users)
 */
router.post(
  '/ask/stream',
  llmLimiter,
  askStreamHandler  // Validation happens inside controller (before headers sent)
);

export default router;
