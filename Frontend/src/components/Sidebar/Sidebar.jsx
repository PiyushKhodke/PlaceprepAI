import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquare,
  FileText,
  Building2,
  Mic,
  User,
  ShieldCheck,
  LogOut,
  Compass,
} from 'lucide-react';
import styles from './Sidebar.module.scss';
import { useAuth } from '../../features/auth/hooks/useAuth';

const NAV_ITEMS = [
  {
    section: 'Overview',
    items: [
      { to: '/dashboard', label: 'Career Hub', Icon: LayoutDashboard },
      { to: '/chat', label: 'Prep Advisor', Icon: MessageSquare },
    ],
  },
  {
    section: 'Career Tools',
    items: [
      { to: '/resume', label: 'Resume Studio', Icon: FileText },
      { to: '/company', label: 'Company Guides', Icon: Building2 },
      { to: '/interview', label: 'Mock Interviews', Icon: Mic },
    ],
  },
  {
    section: 'Account',
    items: [
      { to: '/profile', label: 'Goals & Profile', Icon: User },
    ],
  },
];

const ADMIN_ITEMS = [
  { to: '/admin', label: 'Knowledge Base', Icon: ShieldCheck },
];

/**
 * Sidebar — Clean, collapsible career navigation rail.
 */
const Sidebar = ({ collapsed = false, mobileOpen = false, onMobileClose }) => {
  const { user, handleLogout } = useAuth();
  const navigate = useNavigate();

  const handleLogoutClick = async () => {
    await handleLogout();
    navigate('/login');
  };

  const initials = user?.name
    ? user.name.split(' ').map((w) => w[0]).join('').slice(0, 2)
    : 'PP';

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`${styles.overlay} ${mobileOpen ? styles['overlay--visible'] : ''}`}
        onClick={onMobileClose}
        aria-hidden="true"
      />

      <aside
        className={[
          styles.sidebar,
          collapsed && styles['sidebar--collapsed'],
          !mobileOpen && styles['sidebar--mobile-hidden'],
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="Main navigation"
      >
        {/* Logo */}
        <div className={styles.logo}>
          <div className={styles.logo__brand}>
            <div className={styles.logo__icon}>
              <Compass size={18} strokeWidth={2.2} />
            </div>
            <div className={styles.logo__text}>
              PlacePrep
              <span>Career Studio</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className={styles.nav} aria-label="Primary navigation">
          {NAV_ITEMS.map(({ section, items }) => (
            <div key={section} className={styles['nav-section']}>
              <div className={styles['nav-section-title']}>{section}</div>
              {items.map(({ to, label, Icon, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    [styles['nav-link'], isActive && styles['nav-link--active']]
                      .filter(Boolean)
                      .join(' ')
                  }
                  onClick={onMobileClose}
                  aria-label={label}
                  title={collapsed ? label : undefined}
                >
                  <Icon className={styles['nav-icon']} size={18} strokeWidth={1.85} aria-hidden="true" />
                  <span className={styles['nav-label']}>{label}</span>
                  {badge && <span className={styles['nav-badge']}>{badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}

          {/* Admin section */}
          {user?.role === 'admin' && (
            <div className={styles['nav-section']}>
              <div className={styles['nav-section-title']}>Admin</div>
              {ADMIN_ITEMS.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    [styles['nav-link'], isActive && styles['nav-link--active']]
                      .filter(Boolean)
                      .join(' ')
                  }
                  onClick={onMobileClose}
                  title={collapsed ? label : undefined}
                >
                  <Icon className={styles['nav-icon']} size={18} strokeWidth={1.85} aria-hidden="true" />
                  <span className={styles['nav-label']}>{label}</span>
                </NavLink>
              ))}
            </div>
          )}
        </nav>

        {/* Profile Footer */}
        <div className={styles.profile}>
          <div className={styles['profile-avatar']} aria-hidden="true">
            {initials}
          </div>
          <div className={styles['profile-info']}>
            <div className={styles['profile-info-name']}>{user?.name ?? 'Student'}</div>
            <div className={styles['profile-info-role']}>{user?.targetRole || 'Placement Candidate'}</div>
          </div>
          <button
            type="button"
            className={styles['profile-logout']}
            onClick={handleLogoutClick}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={16} strokeWidth={1.9} />
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
