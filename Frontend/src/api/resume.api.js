/**
 * resume.api.js — API client for Resume Analyzer endpoints.
 */

import { api } from './api';

/**
 * Upload and analyze a resume file (multipart/form-data).
 *
 * @param {FormData} formData Contains 'resume' file, optional 'targetRole', 'targetCompany'
 * @returns {Promise<object>} ResumeAnalysis document
 */
export async function analyzeResume(formData) {
  const res = await api.post('/resume/analyze', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return res.data.data;
}

/**
 * Get history of past resume analyses for the logged-in user.
 *
 * @returns {Promise<Array>} List of analysis summary records
 */
export async function getResumeHistory() {
  const res = await api.get('/resume/history');
  return res.data.data;
}

/**
 * Get a specific resume analysis by ID.
 *
 * @param {string} id
 * @returns {Promise<object>} Full analysis record
 */
export async function getResumeById(id) {
  const res = await api.get(`/resume/${id}`);
  return res.data.data;
}

/**
 * Delete a past resume analysis record.
 *
 * @param {string} id
 * @returns {Promise<object>}
 */
export async function deleteResume(id) {
  const res = await api.delete(`/resume/${id}`);
  return res.data.data;
}
