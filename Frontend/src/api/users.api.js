/**
 * users.api.js — API client for student profile settings.
 */

import { api } from './api';

export const updateMyProfile = async (profileData) => {
  const res = await api.patch('/users/me/profile', profileData);
  return res.data.data;
};
