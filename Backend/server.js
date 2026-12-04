/**
 * server.js — Application entry point.
 * Connects to the database, loads the embedder singleton (Phase 2),
 * and starts the HTTP server with graceful shutdown.
 */

import mongoose from 'mongoose';
import { env } from './src/config/env.js';
import { connectDB } from './src/config/db.js';
import { logger } from './src/utils/logger.js';
import app from './src/app.js';
import { warmUp } from './src/services/rag/embedder.js';

async function startServer() {
  try {
    /* 1. Connect to MongoDB */
    await connectDB();

    /* 2. Warm up the embedding model (non-blocking — downloads once, cached) */
    warmUp().catch((err) => logger.warn(`[Server] Embedder warm-up failed: ${err.message}`));

    /* 3. Start HTTP server */
    const server = app.listen(env.PORT, () => {
      logger.info(`
  ╔══════════════════════════════════════════╗
  ║   PlacePrep AI — Server                  ║
  ║   ENV  : ${env.NODE_ENV.padEnd(32)}║
  ║   PORT : ${String(env.PORT).padEnd(32)}║
  ╚══════════════════════════════════════════╝`);
    });

    /* 3. Graceful shutdown */
    const shutdown = async (signal) => {
      logger.info(`[Server] ${signal} received. Shutting down gracefully…`);
      server.close(async () => {
        logger.info('[Server] HTTP server closed.');
        try {
          await mongoose.connection.close();
          logger.info('[Server] MongoDB connection closed.');
        } catch (e) {
          logger.warn(`[Server] Error closing MongoDB: ${e.message}`);
        }
        process.exit(0);
      });
      // Force-exit after 10 s if graceful shutdown stalls
      setTimeout(() => {
        logger.error('[Server] Forced shutdown after timeout.');
        process.exit(1);
      }, 10_000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    /* 4. Handle unhandled promise rejections */
    process.on('unhandledRejection', (reason) => {
      logger.error('[Server] Unhandled Rejection:', reason);
    });
  } catch (err) {
    logger.error('[Server] Failed to start:', err);
    process.exit(1);
  }
}

startServer();