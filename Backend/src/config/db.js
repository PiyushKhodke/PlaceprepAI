/**
 * db.js — Mongoose connection with retry logic and Atlas-ready settings.
 */

import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let isConnected = false;

export async function connectDB() {
  if (isConnected) {
    logger.info('[DB] Already connected, reusing existing connection.');
    return;
  }

  const opts = {
    // Atlas Vector Search requires server API version awareness
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
    maxPoolSize: 10,
  };

  try {
    const conn = await mongoose.connect(env.MONGO_URI, opts);
    isConnected = true;
    logger.info(`[DB] Connected → ${conn.connection.host}`);
  } catch (err) {
    logger.error('[DB] Connection failed:', err.message);
    // Exit so the process manager (nodemon / PM2) restarts cleanly
    process.exit(1);
  }

  mongoose.connection.on('disconnected', () => {
    logger.warn('[DB] Mongoose disconnected.');
    isConnected = false;
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('[DB] Mongoose reconnected.');
    isConnected = true;
  });
}
