/**
 * requestId.js — Assigns a unique X-Request-Id to every incoming request
 * for distributed tracing and structured log correlation.
 */

import crypto from 'crypto';

export function requestId(req, res, next) {
  const reqId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = reqId;
  res.setHeader('X-Request-Id', reqId);
  next();
}
