/**
 * feedback.routes.js — Routes for student feedback under /api/v1/feedback
 */

import { Router } from 'express';
import { submitFeedback } from '../controllers/feedback.controller.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

/**
 * @route POST /api/v1/feedback
 * @desc Record thumbs up / down with optional comment and chunk flagging
 */
router.post('/', submitFeedback);

export default router;
