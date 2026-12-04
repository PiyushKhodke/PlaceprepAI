/**
 * users.controller.js — User profile management endpoints.
 */

import { z } from 'zod';
import User from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

export const updateProfileSchema = z.object({
  branch: z.string().trim().max(80).optional(),
  graduationYear: z.number().int().min(2000).max(2100).nullable().optional(),
  targetCompanies: z.array(z.string().trim()).optional(),
  targetRole: z.string().trim().max(80).optional(),
  name: z.string().trim().max(80).optional(),
  weakTopics: z.array(z.string().trim()).optional(),
});

function safeUser(u) {
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    branch: u.branch,
    graduationYear: u.graduationYear,
    targetCompanies: u.targetCompanies,
    targetRole: u.targetRole,
    weakTopics: u.weakTopics,
    role: u.role,
    onboardingComplete: u.onboardingComplete,
    avatarUrl: u.avatarUrl,
  };
}

/**
 * PATCH /api/v1/users/me/profile
 * Update student profile: branch, graduationYear, targetCompanies, targetRole, etc.
 */
export async function updateMyProfile(req, res, next) {
  try {
    const validatedData = updateProfileSchema.parse(req.body);

    const updates = {};
    if (validatedData.branch !== undefined) updates.branch = validatedData.branch;
    if (validatedData.graduationYear !== undefined) updates.graduationYear = validatedData.graduationYear;
    if (validatedData.targetCompanies !== undefined) updates.targetCompanies = validatedData.targetCompanies;
    if (validatedData.targetRole !== undefined) updates.targetRole = validatedData.targetRole;
    if (validatedData.name !== undefined) updates.name = validatedData.name;
    if (validatedData.weakTopics !== undefined) updates.weakTopics = validatedData.weakTopics;

    // Mark onboarding complete if targets are provided
    if (updates.targetCompanies?.length || updates.branch || updates.targetRole) {
      updates.onboardingComplete = true;
    }

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    logger.info(`[UsersController] Updated profile for user ${user.email}`);

    res.json({
      success: true,
      data: {
        user: safeUser(user),
      },
    });
  } catch (err) {
    next(err);
  }
}
