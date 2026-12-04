/**
 * rateLimit.js — Configured rate-limit instances.
 * Standard routes use a relaxed limit; LLM endpoints are stricter.
 */

import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const rateLimitResponse = (req, res) => {
  res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests. Please wait a moment and try again.',
    },
  });
};

/** General API rate limit */
export const apiLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS, // 15 min default
  max: env.RATE_LIMIT_MAX,            // 100 requests default
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse,
  validate: { ip: false },
});

/** Stricter limiter for LLM-backed endpoints */
export const llmLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.LLM_RATE_LIMIT_MAX, // 20 requests default
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse,
  validate: { ip: false },
  // Key by user ID when authenticated, otherwise by IP
  keyGenerator: (req) => req.user?.id ?? req.ip,
});

/** Strict brute-force protection for authentication endpoints */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,                  // 10 attempts per 15 min per IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse,
  validate: { ip: false },
});
