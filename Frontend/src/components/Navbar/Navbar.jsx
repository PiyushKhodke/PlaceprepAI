import React, { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { PanelLeft, Menu, Search, User, Sun, Moon } from 'lucide-react';
import styles from './Navbar.module.scss';
import { useTheme } from '../../hooks/useTheme';

const ROUTE_LABELS = {
  '/dashboard': 'Career Hub',
  '/chat':      'Prep Advisor',
  '/resume':    'Resume Studio',
  '/company':   'Company Guides',
  '/interview': 'Mock Interviews',
  '/profile':   'Goals & Profile',
  '/admin':     'Knowledge Base',
};

/**
 * Navbar — Clean top navigation bar with sidebar toggle, breadcrumb, quick search, and theme toggle.
 */
const Navbar = ({ collapsed, onToggleSidebar, onOpenMobile }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');

  const label = ROUTE_LABELS[pathname] ?? 'PlacePrep';

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/chat?q=${encodeURIComponent(q)}`);
    setSearchQuery('');
  };

  return (
    <header
      className={[
        styles.navbar,
        collapsed && styles['navbar--collapsed'],
      ]
        .filter(Boolean)
        .join(' ')}
      role="banner"
    >
      {/* Left */}
      <div className={styles.left}>
        <button
          type="button"
          className={`${styles['menu-btn']} ${styles['menu-btn--desktop']}`}
          onClick={onToggleSidebar}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <PanelLeft size={18} strokeWidth={1.85} />
        </button>

        <button
          type="button"
          className={`${styles['menu-btn']} ${styles['menu-btn--mobile']}`}
          onClick={onOpenMobile}
          aria-label="Open navigation"
        >
          <Menu size={18} strokeWidth={1.85} />
        </button>

        <span className={styles.breadcrumb} aria-label="Current page">
          {label}
        </span>
      </div>

      {/* Center: quick search */}
      <form className={styles.search} role="search" onSubmit={handleSearchSubmit}>
        <Search size={15} strokeWidth={2} className={styles.searchIcon} />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Ask about a company, role, or interview topic…"
          aria-label="Ask the preparation advisor"
        />
      </form>

      {/* Right */}
      <div className={styles.right}>
        <Link
          to="/profile"
          className={styles['icon-btn']}
          aria-label="Goals and profile settings"
          title="Goals & Profile"
        >
          <User size={17} strokeWidth={1.85} />
        </Link>

        <button
          type="button"
          className={`${styles['icon-btn']} ${styles['theme-toggle']}`}
          onClick={toggle}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun size={17} strokeWidth={1.85} /> : <Moon size={17} strokeWidth={1.85} />}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
