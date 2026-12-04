/**
 * useTheme.js — Dark/light theme toggle with localStorage persistence.
 * Applies [data-theme] on <html> element so CSS vars work globally.
 */

import { useState, useEffect } from 'react';

const STORAGE_KEY = 'placeprep-theme';
const DEFAULT_THEME = 'light'; // Default to light career-tech theme

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_THEME;
    return localStorage.getItem(STORAGE_KEY) ?? DEFAULT_THEME;
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  const setDark = () => setTheme('dark');
  const setLight = () => setTheme('light');

  return { theme, toggle, setDark, setLight };
}
