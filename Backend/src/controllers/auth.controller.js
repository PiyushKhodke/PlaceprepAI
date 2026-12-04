/**
 * auth.controller.js — Registration, login, logout, profile management.
 * Uses ES modules, Zod validation schemas, and standardized response shape.
 */

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import TokenBlacklist from '../models/TokenBlacklist.js';
import { AppError } from '../middleware/errorHandler.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/* ── Zod Schemas ──────────────────────────────────────────────────────────── */

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(80).trim(),
  email: z.string().email('Invalid email address').toLowerCase().trim(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  branch: z.string().trim().optional().default(''),
  graduationYear: z.number().int().min(2020).max(2035).optional().nullable(),
  targetCompanies: z.array(z.string()).optional().default([]),
  targetRole: z.string().trim().optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1, 'Password is required'),
});

export const onboardingSchema = z.object({
  branch: z.string().trim().optional(),
  graduationYear: z.number().int().min(2020).max(2035).optional().nullable(),
  targetCompanies: z.array(z.string()).optional(),
  targetRole: z.string().trim().optional(),
});

/* ── Helpers ──────────────────────────────────────────────────────────────── */

/** Sign a JWT and set it as an httpOnly cookie. */
function signTokenAndSetCookie(res, user) {
  const payload = { id: user._id, name: user.name, email: user.email, role: user.role };
  const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

  res.cookie('token', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: env.COOKIE_MAX_AGE,
  });

  return token;
}

/** Safe user object to return in responses (no password hash). */
function safeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    branch: user.branch,
    graduationYear: user.graduationYear,
    targetCompanies: user.targetCompanies,
    targetRole: user.targetRole,
    weakTopics: user.weakTopics,
    onboardingComplete: user.onboardingComplete,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

/* ── Controllers ──────────────────────────────────────────────────────────── */

/**
 * @route   POST /api/v1/auth/register
 * @desc    Create a new student account
 * @access  Public
 */
export async function register(req, res, next) {
  try {
    const { name, email, password, branch, graduationYear, targetCompanies, targetRole } = req.body;

    // Check for existing user
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_IN_USE');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      passwordHash,
      branch,
      graduationYear,
      targetCompanies,
      targetRole,
    });

    signTokenAndSetCookie(res, user);
    logger.info(`[Auth] New user registered: ${email}`);

    return res.status(201).json({
      success: true,
      data: { user: safeUser(user) },
    });
  } catch (err) {
    next(err);
  }
}

const loginFailureMap = new Map();
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

/**
 * @route   POST /api/v1/auth/login
 * @desc    Login with email + password (with brute-force lockout guard)
 * @access  Public
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normEmail = email.toLowerCase().trim();

    // Check lockout state
    const attemptInfo = loginFailureMap.get(normEmail);
    if (attemptInfo && attemptInfo.lockedUntil && Date.now() < attemptInfo.lockedUntil) {
      const waitMin = Math.ceil((attemptInfo.lockedUntil - Date.now()) / 60000);
      throw new AppError(
        `Account temporarily locked due to repeated login failures. Please wait ${waitMin} minute(s).`,
        429,
        'ACCOUNT_LOCKED'
      );
    }

    // Explicitly select passwordHash (excluded by default)
    const user = await User.findOne({ email: normEmail }).select('+passwordHash');
    if (!user) {
      recordFailedAttempt(normEmail);
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      recordFailedAttempt(normEmail);
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    // Clear failed attempts on successful login
    loginFailureMap.delete(normEmail);

    signTokenAndSetCookie(res, user);
    logger.info(`[Auth] User logged in: ${normEmail}`);

    return res.status(200).json({
      success: true,
      data: { user: safeUser(user) },
    });
  } catch (err) {
    next(err);
  }
}

function recordFailedAttempt(email) {
  const info = loginFailureMap.get(email) || { count: 0, lockedUntil: 0 };
  info.count += 1;
  if (info.count >= LOCKOUT_THRESHOLD) {
    info.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    logger.warn(`[Auth] Account lockout triggered for ${email} (attempts: ${info.count})`);
  }
  loginFailureMap.set(email, info);
}

/**
 * @route   POST /api/v1/auth/logout
 * @desc    Invalidate the current JWT
 * @access  Private
 */
export async function logout(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (token) {
      // Add to blacklist (TTL index auto-removes after JWT_EXPIRES_IN)
      await TokenBlacklist.create({ token }).catch(() => {
        // Ignore duplicate-key error if token already blacklisted
      });
    }

    res.clearCookie('token', { httpOnly: true, sameSite: 'strict' });
    return res.status(200).json({
      success: true,
      data: { message: 'Logged out successfully.' },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * @route   GET /api/v1/auth/me
 * @desc    Get current logged-in user
 * @access  Private
 */
export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id).lean();
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    return res.status(200).json({
      success: true,
      data: { user: safeUser(user) },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * @route   PATCH /api/v1/auth/onboarding
 * @desc    Complete onboarding profile (branch, targets, etc.)
 * @access  Private
 */
export async function completeOnboarding(req, res, next) {
  try {
    const { branch, graduationYear, targetCompanies, targetRole } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { branch, graduationYear, targetCompanies, targetRole, onboardingComplete: true },
      { new: true, runValidators: true }
    );

    if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

    return res.status(200).json({
      success: true,
      data: { user: safeUser(user) },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * @route   PATCH /api/v1/auth/profile
 * @desc    Update name / avatar
 * @access  Private
 */
export async function updateProfile(req, res, next) {
  try {
    const { name, avatarUrl } = req.body;
    const updates = {};
    if (name) updates.name = name;
    if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

    return res.status(200).json({ success: true, data: { user: safeUser(user) } });
  } catch (err) {
    next(err);
  }
}