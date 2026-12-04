/**
 * interview.controller.js — Controller for Mock Interview Simulator.
 */

import { z } from 'zod';
import MockInterview from '../models/MockInterview.js';
import {
  startInterview,
  submitTurnAnswer,
  finishInterviewSession,
} from '../services/interview/interviewEngine.js';
import { AppError } from '../middleware/errorHandler.js';

export const startInterviewSchema = z.object({
  company: z.string().optional().default('Amazon'),
  role: z.string().optional().default('Software Engineer'),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional().default('medium'),
  numQuestions: z.number().int().min(5).max(10).optional().default(5),
  focus: z.array(z.string()).optional().default([]),
});

export const submitAnswerSchema = z.object({
  answer: z.string().min(1, 'Answer cannot be empty').max(4000, 'Answer too long'),
});

/**
 * POST /api/v1/interview/start
 */
export async function startInterviewHandler(req, res, next) {
  try {
    const payload = startInterviewSchema.parse(req.body);
    const session = await startInterview({
      userId: req.user.id,
      ...payload,
    });

    res.status(201).json({
      success: true,
      data: session,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/interview/:id/answer
 */
export async function answerTurnHandler(req, res, next) {
  try {
    const { answer } = submitAnswerSchema.parse(req.body);
    const result = await submitTurnAnswer({
      interviewId: req.params.id,
      userId: req.user.id,
      answer,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/interview/:id/finish
 */
export async function finishInterviewHandler(req, res, next) {
  try {
    const report = await finishInterviewSession({
      interviewId: req.params.id,
      userId: req.user.id,
    });

    res.json({
      success: true,
      data: report,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/interview
 * List all past mock interview sessions for the logged-in user.
 */
export async function getInterviewHistoryHandler(req, res, next) {
  try {
    const history = await MockInterview.find({ userId: req.user.id })
      .select('_id company role difficulty overallScore status numQuestions turns createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = history.map((item) => ({
      _id: item._id,
      company: item.company,
      role: item.role,
      difficulty: item.difficulty,
      overallScore: item.overallScore,
      status: item.status,
      questionCount: item.numQuestions || item.turns?.length || 0,
      createdAt: item.createdAt,
    }));

    res.json({
      success: true,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/interview/:id
 * Retrieve details of a specific interview session.
 */
export async function getInterviewByIdHandler(req, res, next) {
  try {
    const interview = await MockInterview.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!interview) {
      throw new AppError('Mock interview session not found.', 404, 'NOT_FOUND');
    }

    res.json({
      success: true,
      data: interview,
    });
  } catch (err) {
    next(err);
  }
}
