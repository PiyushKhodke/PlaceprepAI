/**
 * user.routes.js — Routes for user operations under /api/v1/users
 */

import { Router } from 'express';
import { updateMyProfile } from '../controllers/users.controller.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

/**
 * @route PATCH /api/v1/users/me/profile
 * @desc Update user profile (branch, graduationYear, targetCompanies, targetRole)
 */
router.patch('/me/profile', updateMyProfile);

export default router;
