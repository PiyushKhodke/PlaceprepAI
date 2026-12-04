/**
 * progress.routes.js — Routes for student progress analytics under /api/v1/progress
 */

import { Router } from 'express';
import { getProgressSummary, getProgressRecommendations } from '../controllers/progress.controller.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

/**
 * @route GET /api/v1/progress/summary
 * @desc Get complete progress summary & trends for logged-in student
 */
router.get('/summary', getProgressSummary);

/**
 * @route GET /api/v1/progress/recommendations
 * @desc Get personalized next-best prep actions
 */
router.get('/recommendations', getProgressRecommendations);

export default router;
