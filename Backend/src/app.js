/**
 * app.js — Express application factory.
 * Wires all middleware and routes in the correct order.
 */

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.routes.js';
import kbRoutes    from './routes/kb.routes.js';
import ragRoutes   from './routes/rag.routes.js';
import chatRoutes  from './routes/chat.routes.js';
import resumeRoutes from './routes/resume.routes.js';
import companyRoutes from './routes/company.routes.js';
import interviewRoutes from './routes/interview.routes.js';
import progressRoutes from './routes/progress.routes.js';
import feedbackRoutes from './routes/feedback.routes.js';
import adminRoutes from './routes/admin.routes.js';
import userRoutes from './routes/user.routes.js';
import mongoose from 'mongoose';
import { requestId } from './middleware/requestId.js';
import { logger } from './utils/logger.js';

const app = express();

/* ── Request Tracing & Structured Log Context ────────────────────────────── */
app.use(requestId);

/* ── Security ────────────────────────────────────────────────────────────── */
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'", env.CLIENT_ORIGIN, "http://localhost:5173"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true, // Allow cookies
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  })
);

/* ── Body Parsing (strict size bounds) ───────────────────────────────────── */
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

/* ── Rate Limiting ───────────────────────────────────────────────────────── */
app.use('/api', apiLimiter);

/* ── Health & Readiness Probes ───────────────────────────────────────────── */
const healthHandler = (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      memoryMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    },
  });
};

const readyHandler = (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  if (!dbConnected) {
    return res.status(503).json({
      success: false,
      error: { code: 'NOT_READY', message: 'Database connection not ready' },
    });
  }
  return res.json({
    success: true,
    data: { status: 'ready', database: 'connected' },
  });
};

app.get('/health', healthHandler);
app.get('/api/v1/health', healthHandler);
app.get('/ready', readyHandler);
app.get('/api/v1/ready', readyHandler);

/* ── Routes ──────────────────────────────────────────────────────────────── */
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/kb',   kbRoutes);   // Phase 2: KB management
app.use('/api/v1/rag',  ragRoutes);  // Phase 3: RAG pipeline
app.use('/api/v1/chat',      chatRoutes);      // Phase 4: Chat module
app.use('/api/v1/resume',    resumeRoutes);    // Phase 5: Resume Analyzer
app.use('/api/v1/company',   companyRoutes);   // Phase 6A: Company Prep
app.use('/api/v1/interview', interviewRoutes); // Phase 6B: Mock Interview Simulator
app.use('/api/v1/progress',  progressRoutes);  // Phase 7: Progress dashboard
app.use('/api/v1/feedback',  feedbackRoutes);  // Phase 7: Feedback loop
app.use('/api/v1/admin',     adminRoutes);     // Phase 7: Admin flagged chunks

/* ── 404 Handler ─────────────────────────────────────────────────────────── */
app.use((req, res) => {
  logger.warn(`[404] ${req.method} ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found.` },
  });
});

/* ── Centralized Error Handler ───────────────────────────────────────────── */
app.use(errorHandler);

export default app;