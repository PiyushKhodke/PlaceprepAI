/**
 * company.api.js — API client for Company-wise Interview Preparation.
 */

import { api } from './api';

/**
 * Fetch list of companies and roles available in the knowledge base.
 */
export async function getCompanyList() {
  const res = await api.get('/company/list');
  return res.data.data;
}

/**
 * Generate full company prep pack.
 *
 * @param {{ company: string, role?: string, level?: string }} data
 */
export async function getCompanyPrep(data) {
  const res = await api.post('/company/prep', data);
  return res.data.data;
}
