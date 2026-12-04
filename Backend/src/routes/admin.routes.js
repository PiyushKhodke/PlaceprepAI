/**
 * admin.routes.js — Routes for admin operations under /api/v1/admin
 */

import { Router } from 'express';
import { getFlaggedChunks, unflagChunk, deleteChunk } from '../controllers/feedback.controller.js';
import { protect, restrictTo } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.use(restrictTo('admin'));

/**
 * @route GET /api/v1/admin/flagged-chunks
 * @desc Get all flagged or downvoted chunks
 */
router.get('/flagged-chunks', getFlaggedChunks);

/**
 * @route POST /api/v1/admin/chunks/:id/unflag
 * @desc Reset flag status and flag count on a chunk
 */
router.post('/chunks/:id/unflag', unflagChunk);

/**
 * @route DELETE /api/v1/admin/chunks/:id
 * @desc Permanently delete a toxic / inaccurate chunk
 */
router.delete('/chunks/:id', deleteChunk);

export default router;
