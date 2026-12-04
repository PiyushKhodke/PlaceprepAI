/**
 * api.js — Shared Axios instance with base URL and credential handling.
 * All feature API modules import from here.
 */

import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Response interceptor: unwrap { success, data } envelope
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Normalize error shape
    const message =
      error.response?.data?.error?.message ??
      error.response?.data?.message ??
      error.message ??
      'An unexpected error occurred.';
    return Promise.reject(new Error(message));
  }
);
