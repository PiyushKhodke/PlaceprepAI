/**
 * feedback.controller.js — Handles student feedback (thumbs up/down) on AI-generated content
 * and automated chunk flagging / decay.
 */

import { z } from 'zod';
import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import Chunk from '../models/Chunk.js';
import ChatSession from '../models/ChatSession.js';
import AdminAudit from '../models/AdminAudit.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

export const feedbackSubmissionSchema = z.object({
  messageId: z.string().min(1, 'messageId is required'),
  sessionId: z.string().optional(),
  rating: z.union([
    z.literal('up'),
    z.literal('down'),
    z.literal(1),
    z.literal(-1),
  ]),
  comment: z.string().max(500).optional().default(''),
  chunkIds: z.array(z.string()).optional().default([]),
  module: z.string().optional().default('chat'),
});

/**
 * Normalizes rating string ('up' / 'down') or number (1 / -1) to numeric +1 / -1.
 */
function normalizeRating(r) {
  if (r === 'up' || r === 1) return 1;
  if (r === 'down' || r === -1) return -1;
  return 1;
}

/**
 * Resolves chunk IDs associated with a message if not provided in the payload.
 */
async function resolveChunkIds(messageId, explicitChunkIds = []) {
  if (Array.isArray(explicitChunkIds) && explicitChunkIds.length > 0) {
    return explicitChunkIds;
  }

  try {
    // Try to find in ChatSession
    const session = await ChatSession.findOne(
      { 'messages._id': messageId },
      { 'messages.$': 1 }
    ).lean();

    if (session?.messages?.[0]) {
      const msg = session.messages[0];
      const fromCitations = (msg.citations || [])
        .map((c) => c.chunkId || c._id)
        .filter(Boolean)
        .map(String);

      const fromRetrieved = (msg.retrievedChunkIds || []).map(String);
      const combined = Array.from(new Set([...fromCitations, ...fromRetrieved]));
      if (combined.length > 0) return combined;
    }
  } catch (err) {
    logger.warn(`[Feedback] Error resolving chunks for message ${messageId}: ${err.message}`);
  }

  return [];
}

/**
 * POST /api/v1/feedback
 * Records student thumbs up/down.
 * Downvote (+1 flagCount): if flagCount >= FLAG_THRESHOLD, sets flagged = true (excluded from retrieval).
 * Upvote (-1 flagCount, min 0): decays flagCount. If below threshold, unflags.
 */
export async function submitFeedback(req, res, next) {
  try {
    const { messageId, sessionId, rating, comment, chunkIds, module } =
      feedbackSubmissionSchema.parse(req.body);

    const numericRating = normalizeRating(rating);
    const resolvedChunkIds = await resolveChunkIds(messageId, chunkIds);
    const flagThreshold = env.FLAG_THRESHOLD || 3;

    let validMessageObjectId = null;
    try {
      validMessageObjectId = new mongoose.Types.ObjectId(messageId);
    } catch {
      validMessageObjectId = new mongoose.Types.ObjectId();
    }

    // Record feedback entry
    const feedbackDoc = await Feedback.create({
      userId: req.user.id,
      messageId: validMessageObjectId,
      sessionId: sessionId && mongoose.isValidObjectId(sessionId) ? sessionId : null,
      rating: numericRating,
      comment,
      chunkIds: resolvedChunkIds.filter((id) => mongoose.isValidObjectId(id)),
      module,
    });

    const affectedChunks = [];

    // Process chunk flags
    for (const cid of resolvedChunkIds) {
      if (!mongoose.isValidObjectId(cid)) continue;
      try {
        const chunk = await Chunk.findById(cid);
        if (!chunk) continue;

        if (numericRating === -1) {
          // Downvote: increment flag count
          chunk.flagCount = (chunk.flagCount || 0) + 1;
          if (chunk.flagCount >= flagThreshold) {
            chunk.flagged = true;
            logger.warn(
              `[Feedback] Chunk ${cid} FLAGGED for admin review (downvotes: ${chunk.flagCount} >= ${flagThreshold})`
            );
          }
        } else if (numericRating === 1) {
          // Upvote: decay flag count
          chunk.flagCount = Math.max(0, (chunk.flagCount || 0) - 1);
          if (chunk.flagCount < flagThreshold && chunk.flagged) {
            chunk.flagged = false;
            logger.info(`[Feedback] Chunk ${cid} UNFLAGGED due to upvote decay (downvotes: ${chunk.flagCount})`);
          }
        }

        await chunk.save();
        affectedChunks.push({
          chunkId: String(chunk._id),
          flagCount: chunk.flagCount,
          flagged: chunk.flagged,
        });
      } catch (chunkErr) {
        logger.warn(`[Feedback] Failed to update chunk ${cid}: ${chunkErr.message}`);
      }
    }

    res.json({
      success: true,
      data: {
        feedbackId: feedbackDoc._id,
        rating: numericRating === 1 ? 'up' : 'down',
        affectedChunksCount: affectedChunks.length,
        affectedChunks,
        message: 'Feedback processed successfully',
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/flagged-chunks
 * List all flagged chunks (or chunks with flagCount > 0) for admin review.
 */
export async function getFlaggedChunks(req, res, next) {
  try {
    const chunks = await Chunk.find({
      $or: [{ flagged: true }, { flagCount: { $gt: 0 } }],
    })
      .populate('documentId', 'title filename sourceType')
      .sort({ flagCount: -1, updatedAt: -1 })
      .lean();

    const formatted = chunks.map((c) => ({
      _id: c._id,
      text: c.text,
      snippet: c.text.slice(0, 250) + (c.text.length > 250 ? '...' : ''),
      metadata: c.metadata,
      flagCount: c.flagCount || 0,
      flagged: Boolean(c.flagged),
      document: c.documentId || { title: 'Unknown Document' },
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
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
 * POST /api/v1/admin/chunks/:id/unflag
 * Admin unflags a chunk and resets its flag count to 0.
 */
export async function unflagChunk(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid chunk ID', 400);
    }

    const chunk = await Chunk.findById(id);
    if (!chunk) {
      throw new AppError('Chunk not found', 404);
    }

    chunk.flagged = false;
    chunk.flagCount = 0;
    await chunk.save();

    await AdminAudit.create({
      adminId: req.user.id,
      action: 'UNFLAG_CHUNK',
      targetId: String(chunk._id),
      ip: req.ip || '',
    }).catch((err) => logger.warn(`[Audit] Failed to log UNFLAG_CHUNK: ${err.message}`));

    logger.info(`[Admin] Chunk ${id} unflagged and reset by admin`);

    res.json({
      success: true,
      data: {
        chunkId: chunk._id,
        flagged: false,
        flagCount: 0,
        message: 'Chunk unflagged successfully',
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/admin/chunks/:id
 * Admin permanently deletes an inaccurate or toxic chunk.
 */
export async function deleteChunk(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid chunk ID', 400);
    }

    const chunk = await Chunk.findByIdAndDelete(id);
    if (!chunk) {
      throw new AppError('Chunk not found', 404);
    }

    await AdminAudit.create({
      adminId: req.user.id,
      action: 'DELETE_CHUNK',
      targetId: id,
      ip: req.ip || '',
    }).catch((err) => logger.warn(`[Audit] Failed to log DELETE_CHUNK: ${err.message}`));

    logger.warn(`[Admin] Chunk ${id} permanently deleted by admin`);

    res.json({
      success: true,
      data: {
        chunkId: id,
        message: 'Chunk deleted permanently',
      },
    });
  } catch (err) {
    next(err);
  }
}
