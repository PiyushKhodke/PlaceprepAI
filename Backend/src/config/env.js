/**
 * env.js — Centralised environment variable loader and validator.
 * All config access in the app goes through this module so missing
 * vars are caught at startup rather than at runtime.
 */

import 'dotenv/config';

/** Helper – throws if a required env var is absent. */
function required(key) {
  const val = process.env[key];
  if (!val) throw new Error(`[env] Missing required environment variable: ${key}`);
  return val;
}

/** Helper – returns the value or a default. */
function optional(key, defaultValue = '') {
  return process.env[key] ?? defaultValue;
}

export const env = {
  /* ── Server ───────────────────────────────────────────── */
  NODE_ENV: optional('NODE_ENV', 'development'),
  PORT: parseInt(optional('PORT', '5000'), 10),
  CLIENT_ORIGIN: optional('CLIENT_ORIGIN', 'http://localhost:5173'),

  /* ── Database ─────────────────────────────────────────── */
  MONGO_URI: required('MONGO_URI'),

  /* ── Auth ─────────────────────────────────────────────── */
  JWT_SECRET: required('JWT_SECRET'),
  JWT_EXPIRES_IN: optional('JWT_EXPIRES_IN', '7d'),
  COOKIE_MAX_AGE: parseInt(optional('COOKIE_MAX_AGE', String(7 * 24 * 60 * 60 * 1000)), 10),

  /* ── LLM Provider ─────────────────────────────────────── */
  LLM_PROVIDER: optional('LLM_PROVIDER', 'groq'), // groq | openai | ollama
  GROQ_API_KEY: optional('GROQ_API_KEY'),
  GROQ_MODEL: optional('GROQ_MODEL', 'llama3-70b-8192'),
  OPENAI_API_KEY: optional('OPENAI_API_KEY'),
  OPENAI_MODEL: optional('OPENAI_MODEL', 'gpt-4o-mini'),
  OLLAMA_BASE_URL: optional('OLLAMA_BASE_URL', 'http://localhost:11434'),
  OLLAMA_MODEL: optional('OLLAMA_MODEL', 'llama3'),

  /* ── Vector / RAG ─────────────────────────────────────── */
  VECTOR_BACKEND: optional('VECTOR_BACKEND', 'memory'), // atlas | memory
  EMBEDDING_MODEL: optional('EMBEDDING_MODEL', 'Xenova/all-MiniLM-L6-v2'),
  EMBEDDING_DIM: parseInt(optional('EMBEDDING_DIM', '384'), 10),
  CHUNK_SIZE: parseInt(optional('CHUNK_SIZE', '400'), 10),
  CHUNK_OVERLAP: parseInt(optional('CHUNK_OVERLAP', '50'), 10),
  RETRIEVAL_TOP_K: parseInt(optional('RETRIEVAL_TOP_K', '10'), 10),
  RERANK_TOP_N: parseInt(optional('RERANK_TOP_N', '5'), 10),

  /* ── Rate Limits ──────────────────────────────────────── */
  RATE_LIMIT_WINDOW_MS: parseInt(optional('RATE_LIMIT_WINDOW_MS', String(15 * 60 * 1000)), 10),
  RATE_LIMIT_MAX: parseInt(optional('RATE_LIMIT_MAX', '100'), 10),
  LLM_RATE_LIMIT_MAX: parseInt(optional('LLM_RATE_LIMIT_MAX', '20'), 10),

  /* ── File Upload ──────────────────────────────────────── */
  UPLOAD_MAX_SIZE_BYTES: parseInt(optional('UPLOAD_MAX_SIZE_BYTES', String(5 * 1024 * 1024)), 10),

  /* ── Logging ──────────────────────────────────────────── */
  LOG_LEVEL: optional('LOG_LEVEL', 'info'),

  /* ── Feedback & Guardrails ────────────────────────────── */
  FLAG_THRESHOLD: parseInt(optional('FLAG_THRESHOLD', '3'), 10),
};
