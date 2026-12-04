/**
 * auth.context.jsx — Authentication context provider.
 * Fetches and stores the current user on app load.
 */

import { createContext, useState, useEffect, useCallback } from 'react';
import { getMe } from './services/auth.api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true while verifying session

  const refreshUser = useCallback(async () => {
    try {
      const data = await getMe();
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, setLoading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};