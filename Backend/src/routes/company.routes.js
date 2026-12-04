/**
 * company.routes.js — Endpoints for Company-wise prep under /api/v1/company.
 */

import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { llmLimiter } from '../middleware/rateLimit.js';
import {
  getCompanyListHandler,
  getCompanyPrepHandler,
  companyPrepRequestSchema,
} from '../controllers/company.controller.js';

const router = Router();

router.use(protect);

router.get('/list', getCompanyListHandler);
router.post('/prep', llmLimiter, validate(companyPrepRequestSchema, 'body'), getCompanyPrepHandler);

export default router;
