/**
 * rag.controller.js — REST + SSE endpoints for the RAG pipeline.
 *
 * POST /api/v1/rag/ask        → full JSON response
 * POST /api/v1/rag/ask/stream → Server-Sent Events (token stream)
 */

import { z } from 'zod';
import { runRag, streamRag } from '../services/rag/ragPipeline.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';
import User from '../models/User.js';

/* ── Zod request schema ───────────────────────────────────────────────────── */

export const askSchema = z.object({
  query: z
    .string()
    .min(3, 'Query must be at least 3 characters')
    .max(1000, 'Query too long (max 1000 chars)')
    .trim(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(20, 'History too long (max 20 turns)')
    .optional()
    .default([]),
  mode: z.enum(['chat', 'quiz', 'mock']).optional().default('chat'),
});

/* ── Helper: fetch full user profile for personalisation ─────────────────── */
async function getUserProfile(userId) {
  try {
    const user = await User.findById(userId)
      .select('name branch targetCompanies weakTopics targetRole')
      .lean();
    return user;
  } catch {
    return null; // Non-fatal — proceed without personalisation
  }
}

/* ── Controllers ──────────────────────────────────────────────────────────── */

/**
 * POST /api/v1/rag/ask
 * Returns the full RAG answer as JSON.
 */
export async function askHandler(req, res, next) {
  try {
    const { query, history, mode } = askSchema.parse(req.body);
    const user = await getUserProfile(req.user.id);

    logger.info(`[RAG API] /ask — user=${req.user.id} query="${query.slice(0, 80)}"`);

    const result = await runRag({ query, user, history, mode });

    return res.json({
      success: true,
      data: {
        answer: result.answer,
        citations: result.citations,
        timings: result.timings,
        retrievedChunkIds: result.retrievedChunkIds,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/rag/ask/stream
 * Streams answer tokens as Server-Sent Events.
 *
 * SSE event types:
 *   event: token   data: {"token": "..."}
 *   event: done    data: {"citations": [...], "timings": {...}}
 *   event: error   data: {"message": "..."}
 */
export async function askStreamHandler(req, res, next) {
  try {
    const { query, history } = askSchema.parse(req.body);
    const user = await getUserProfile(req.user.id);

    logger.info(`[RAG API] /ask/stream — user=${req.user.id} query="${query.slice(0, 80)}"`);

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
    res.flushHeaders();

    // Keep-alive ping every 15 s to prevent proxy timeouts
    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 15_000);

    const cleanup = () => {
      clearInterval(keepAlive);
    };

    req.on('close', cleanup);

    try {
      for await (const event of streamRag({ query, user, history })) {
        if (typeof event === 'string') {
          // Token chunk
          res.write(`event: token\ndata: ${JSON.stringify({ token: event })}\n\n`);
        } else if (event?.type === 'done') {
          // Final metadata
          res.write(
            `event: done\ndata: ${JSON.stringify({
              citations: event.citations,
              timings: event.timings,
              retrievedChunkIds: event.retrievedChunkIds,
            })}\n\n`
          );
        }
      }
    } catch (streamErr) {
      logger.error(`[RAG Stream] Error during streaming: ${streamErr.message}`);
      res.write(`event: error\ndata: ${JSON.stringify({ message: streamErr.message })}\n\n`);
    } finally {
      cleanup();
      res.end();
    }
  } catch (err) {
    // Headers not sent yet (validation error) — use normal error handler
    if (!res.headersSent) {
      next(err);
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ message: err.message })}\n\n`);
      res.end();
    }
  }
}
