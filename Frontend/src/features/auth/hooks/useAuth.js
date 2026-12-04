/**
 * useAuth.js — Hook exposing auth context + login/register/logout actions.
 */

import { useContext } from 'react';
import { AuthContext } from '../auth.context';
import { login, register, logout } from '../services/auth.api';

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');

  const { user, setUser, loading, setLoading, refreshUser } = context;

  const handleLogin = async ({ email, password }) => {
    setLoading(true);
    try {
      const data = await login({ email, password });
      setUser(data.user);
      return true;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async ({ name, email, password }) => {
    setLoading(true);
    try {
      const data = await register({ name, email, password });
      setUser(data.user);
      return true;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await logout();
      setUser(null);
    } catch {
      // Clear locally even if server call fails
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  return { user, loading, handleLogin, handleRegister, handleLogout, refreshUser };
};
