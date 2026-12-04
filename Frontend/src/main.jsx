import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/main.scss'; // Global design system (replaces old style.scss)

// Apply stored theme before React renders to avoid flash
const storedTheme = localStorage.getItem('placeprep-theme') ?? 'dark';
document.documentElement.setAttribute('data-theme', storedTheme);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
