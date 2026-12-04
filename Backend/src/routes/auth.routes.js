/**
 * auth.routes.js — Authentication routes under /api/v1/auth
 */

import { Router } from 'express';
import {
  register,
  login,
  logout,
  getMe,
  completeOnboarding,
  updateProfile,
  registerSchema,
  loginSchema,
  onboardingSchema,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';

const router = Router();

/**
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
router.post('/register', authLimiter, validate(registerSchema), register);

/**
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
router.post('/login', authLimiter, validate(loginSchema), login);

/**
 * @route   POST /api/v1/auth/logout
 * @access  Private (token needed to blacklist it)
 */
router.post('/logout', protect, logout);

/**
 * @route   GET /api/v1/auth/me
 * @access  Private
 */
router.get('/me', protect, getMe);

/**
 * @route   PATCH /api/v1/auth/onboarding
 * @access  Private
 */
router.patch('/onboarding', protect, validate(onboardingSchema), completeOnboarding);

/**
 * @route   PATCH /api/v1/auth/profile
 * @access  Private
 */
router.patch('/profile', protect, updateProfile);

export default router;