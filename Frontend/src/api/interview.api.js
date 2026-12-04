/**
 * interview.api.js — API client for Mock Interview Simulator.
 */

import { api } from './api';

/**
 * Start a new mock interview session.
 *
 * @param {{ company?: string, role?: string, difficulty?: string, numQuestions?: number, focus?: string[] }} data
 */
export async function startInterview(data) {
  const res = await api.post('/interview/start', data);
  return res.data.data;
}

/**
 * Submit candidate answer for the current interview turn.
 *
 * @param {string} id Interview ID
 * @param {string} answer Candidate answer text
 */
export async function submitTurnAnswer(id, answer) {
  const res = await api.post(`/interview/${id}/answer`, { answer });
  return res.data.data;
}

/**
 * Finish interview session and generate final performance report.
 *
 * @param {string} id Interview ID
 */
export async function finishInterview(id) {
  const res = await api.post(`/interview/${id}/finish`);
  return res.data.data;
}

/**
 * Get history of past mock interviews for the current user.
 */
export async function getInterviewHistory() {
  const res = await api.get('/interview');
  return res.data.data;
}

/**
 * Get a specific mock interview session by ID.
 *
 * @param {string} id Interview ID
 */
export async function getInterviewById(id) {
  const res = await api.get(`/interview/${id}`);
  return res.data.data;
}
