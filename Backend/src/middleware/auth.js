/**
 * auth.js — JWT authentication middleware.
 * Reads the token from an httpOnly cookie or Bearer header.
 */

import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import TokenBlacklist from '../models/TokenBlacklist.js';
import { AppError } from './errorHandler.js';

/**
 * Protect a route — attaches decoded user payload to req.user.
 */
export async function protect(req, _res, next) {
  try {
    // Support both cookie and Authorization: Bearer header
    let token = req.cookies?.token;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      throw new AppError('Authentication required. Please log in.', 401, 'NO_TOKEN');
    }

    // Check blacklist (logout tokens)
    const blacklisted = await TokenBlacklist.findOne({ token }).lean();
    if (blacklisted) {
      throw new AppError('Token has been revoked. Please log in again.', 401, 'TOKEN_REVOKED');
    }

    // Verify signature and expiry
    const decoded = jwt.verify(token, env.JWT_SECRET);
    req.user = decoded; // { id, name, email, role, iat, exp }
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Restrict to specified roles (use after `protect`).
 * @param  {...string} roles - e.g. 'admin'
 */
export function restrictTo(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user?.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
      );
    }
    next();
  };
}
