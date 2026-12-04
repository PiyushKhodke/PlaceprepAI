/**
 * TokenBlacklist.js — Stores invalidated JWT tokens (logout).
 * Documents auto-expire after the JWT max age so the collection
 * stays bounded without manual cleanup.
 */

import mongoose from 'mongoose';
import { env } from '../config/env.js';

const tokenBlacklistSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
    },
  },
  {
    timestamps: true,
  }
);

// TTL index: automatically delete after JWT_EXPIRES_IN seconds
// Convert "7d" → seconds  (only handles simple d/h/m formats)
function parseDurationToSeconds(str) {
  const match = str.match(/^(\d+)([dhm])$/);
  if (!match) return 7 * 24 * 3600;
  const [, num, unit] = match;
  const multipliers = { d: 86400, h: 3600, m: 60 };
  return parseInt(num, 10) * (multipliers[unit] ?? 86400);
}

tokenBlacklistSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: parseDurationToSeconds(env.JWT_EXPIRES_IN) }
);

const TokenBlacklist = mongoose.model('TokenBlacklist', tokenBlacklistSchema);
export default TokenBlacklist;
