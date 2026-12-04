/**
 * resume.routes.js — Resume analyzer routes under /api/v1/resume.
 */

import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { llmLimiter } from '../middleware/rateLimit.js';
import {
  analyzeResumeHandler,
  uploadResumeMiddleware,
  getResumeHistory,
  getResumeById,
  deleteResume,
} from '../controllers/resume.controller.js';

const router = Router();

// All resume routes are protected
router.use(protect);

router.post('/analyze', llmLimiter, uploadResumeMiddleware, analyzeResumeHandler);
router.get('/history', getResumeHistory);
router.get('/:id', getResumeById);
router.delete('/:id', deleteResume);

export default router;
