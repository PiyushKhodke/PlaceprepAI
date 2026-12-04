/**
 * interview.routes.js — Endpoints for Mock Interview Simulator under /api/v1/interview.
 */

import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { llmLimiter } from '../middleware/rateLimit.js';
import {
  startInterviewHandler,
  answerTurnHandler,
  finishInterviewHandler,
  getInterviewHistoryHandler,
  getInterviewByIdHandler,
  startInterviewSchema,
  submitAnswerSchema,
} from '../controllers/interview.controller.js';

const router = Router();

router.use(protect);

router.get('/', getInterviewHistoryHandler);
router.post('/start', llmLimiter, validate(startInterviewSchema, 'body'), startInterviewHandler);
router.post('/:id/answer', llmLimiter, validate(submitAnswerSchema, 'body'), answerTurnHandler);
router.post('/:id/finish', llmLimiter, finishInterviewHandler);
router.get('/:id', getInterviewByIdHandler);

export default router;
