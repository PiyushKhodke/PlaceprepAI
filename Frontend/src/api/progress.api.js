/**
 * progress.api.js — API client for student placement progress and analytics.
 */

import { api } from './api';

export const getProgressSummary = async () => {
  const res = await api.get('/progress/summary');
  return res.data.data;
};

export const getProgressRecommendations = async () => {
  const res = await api.get('/progress/recommendations');
  return res.data.data;
};
