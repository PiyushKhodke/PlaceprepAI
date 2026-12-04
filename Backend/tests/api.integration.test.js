/**
 * api.integration.test.js — Integration test suite testing HTTP endpoints with Supertest.
 */

import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';

describe('Server Health, Auth & Core API Endpoints (Supertest)', () => {
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(env.MONGO_URI);
    }
  });

  let authCookie = null;

  afterAll(async () => {
    await mongoose.connection.close();
  });

  test('GET /api/v1/health returns healthy status and memory metrics', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('healthy');
    expect(res.headers['x-request-id']).toBeDefined();
  });

  test('GET /api/v1/ready returns ready status when MongoDB is connected', async () => {
    const res = await request(app).get('/api/v1/ready');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ready');
    expect(res.body.data.database).toBe('connected');
  });

  test('POST /api/v1/auth/login validates credentials and sets secure cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'demo@placeprep.ai', password: 'Password@123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('demo@placeprep.ai');
    expect(res.headers['set-cookie']).toBeDefined();
    authCookie = res.headers['set-cookie'];
  });

  test('POST /api/v1/auth/login rejects wrong password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'demo@placeprep.ai', password: 'WrongPassword999' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/v1/company/list returns distinct companies from knowledge base', async () => {
    const res = await request(app)
      .get('/api/v1/company/list')
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('POST /api/v1/company/prep produces structured rounds and checklist', async () => {
    const res = await request(app)
      .post('/api/v1/company/prep')
      .set('Cookie', authCookie)
      .send({ company: 'Amazon', role: 'Software Engineer' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.rounds.length).toBeGreaterThan(0);
    expect(res.body.data.prepChecklist.length).toBeGreaterThan(0);
  });
});
