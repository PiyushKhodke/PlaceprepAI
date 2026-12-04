/**
 * progress.controller.js — Controller endpoints for student progress summary & recommendations.
 */

import { getStudentProgressSummary, getRecommendations } from '../services/progress/progressService.js';
import { logger } from '../utils/logger.js';

/**
 * GET /api/v1/progress/summary
 * Returns aggregated accuracy over time, topic breakdowns, interview trends, resume trends, weak topics, and streak.
 */
export async function getProgressSummary(req, res, next) {
  try {
    const userId = req.user.id;
    const summary = await getStudentProgressSummary(userId);

    res.json({
      success: true,
      data: summary,
    });
  } catch (err) {
    logger.error(`[ProgressController] getProgressSummary error: ${err.message}`);
    next(err);
  }
}

/**
 * GET /api/v1/progress/recommendations
 * Returns intelligent next-best actions for weak topics, target companies, and resume optimization.
 */
export async function getProgressRecommendations(req, res, next) {
  try {
    const userId = req.user.id;
    const recommendations = await getRecommendations(userId);

    res.json({
      success: true,
      data: recommendations,
    });
  } catch (err) {
    logger.error(`[ProgressController] getProgressRecommendations error: ${err.message}`);
    next(err);
  }
}
