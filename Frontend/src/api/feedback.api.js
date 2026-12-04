/**
 * feedback.api.js — API client for thumbs up/down feedback and admin chunk management.
 */

import { api } from './api';

export const submitFeedback = async ({ messageId, sessionId, rating, comment, chunkIds, module }) => {
  const res = await api.post('/feedback', {
    messageId,
    sessionId,
    rating,
    comment,
    chunkIds,
    module,
  });
  return res.data.data;
};

export const getFlaggedChunks = async () => {
  const res = await api.get('/admin/flagged-chunks');
  return res.data.data;
};

export const unflagChunk = async (chunkId) => {
  const res = await api.post(`/admin/chunks/${chunkId}/unflag`);
  return res.data.data;
};

export const deleteChunk = async (chunkId) => {
  const res = await api.delete(`/admin/chunks/${chunkId}`);
  return res.data.data;
};
