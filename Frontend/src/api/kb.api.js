/**
 * kb.api.js — Admin Knowledge Base management API client.
 */

import { api } from './api';

export const uploadKbDocument = async (formData, onProgress) => {
  const res = await api.post('/kb/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(percent);
      }
    },
  });
  return res.data.data;
};

export const listKbDocuments = async (params = {}) => {
  const res = await api.get('/kb/documents', { params });
  return res.data.data;
};

export const getKbDocument = async (id) => {
  const res = await api.get(`/kb/documents/${id}`);
  return res.data.data;
};

export const deleteKbDocument = async (id) => {
  const res = await api.delete(`/kb/documents/${id}`);
  return res.data.data;
};

export const getDocChunks = async (id) => {
  const res = await api.get(`/kb/documents/${id}/chunks`);
  return res.data.data;
};

export const reingestKbDocument = async (id) => {
  const res = await api.post(`/kb/documents/${id}/reingest`);
  return res.data.data;
};
