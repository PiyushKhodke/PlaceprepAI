/**
 * auth.api.js — Auth API calls using the shared axios instance.
 */

import { api } from '../../../api/api';

export async function register({ name, email, password }) {
  const res = await api.post('/auth/register', { name, email, password });
  return res.data.data;
}

export async function login({ email, password }) {
  const res = await api.post('/auth/login', { email, password });
  return res.data.data;
}

export async function logout() {
  const res = await api.post('/auth/logout');
  return res.data.data;
}

export async function getMe() {
  const res = await api.get('/auth/me');
  return res.data.data;
}

export async function completeOnboarding({ branch, graduationYear, targetCompanies, targetRole }) {
  const res = await api.patch('/auth/onboarding', {
    branch,
    graduationYear,
    targetCompanies,
    targetRole,
  });
  return res.data.data;
}

export async function updateProfile({ name, avatarUrl }) {
  const res = await api.patch('/auth/profile', { name, avatarUrl });
  return res.data.data;
}