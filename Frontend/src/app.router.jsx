import { createBrowserRouter, Navigate } from 'react-router-dom';

// Auth pages
import Login      from './features/auth/pages/Login';
import Register   from './features/auth/pages/Register';
import Onboarding from './features/auth/pages/Onboarding';
import Protected  from './features/auth/components/Protected';

// Layout
import AppShell   from './components/AppShell/AppShell';

// Pages
import Dashboard     from './pages/Dashboard/Dashboard';
import Chat          from './pages/Chat/Chat';
import Resume        from './pages/Resume/Resume';
import CompanyPrep   from './pages/CompanyPrep/CompanyPrep';
import MockInterview from './pages/MockInterview/MockInterview';
import ProfileSettings from './pages/Profile/ProfileSettings';
import AdminKbManager from './pages/Admin/AdminKbManager';

/** Wrap any page that needs the sidebar + navbar layout */
const AppPage = ({ children }) => (
  <Protected>
    <AppShell>{children}</AppShell>
  </Protected>
);

export const router = createBrowserRouter([
  /* ── Public ── */
  { path: '/login',      element: <Login /> },
  { path: '/register',   element: <Register /> },
  { path: '/onboarding', element: <Protected><Onboarding /></Protected> },

  /* ── Protected (with AppShell) ── */
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '/dashboard',
    element: <AppPage><Dashboard /></AppPage>,
  },
  {
    path: '/chat',
    element: <AppPage><Chat /></AppPage>,
  },
  {
    path: '/resume',
    element: <AppPage><Resume /></AppPage>,
  },
  {
    path: '/company',
    element: <AppPage><CompanyPrep /></AppPage>,
  },
  {
    path: '/interview',
    element: <AppPage><MockInterview /></AppPage>,
  },
  {
    path: '/profile',
    element: <AppPage><ProfileSettings /></AppPage>,
  },
  {
    path: '/admin',
    element: <AppPage><AdminKbManager /></AppPage>,
  },

  /* ── Catch-all ── */
  {
    path: '*',
    element: (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
        background: 'var(--bg)',
        color: 'var(--text)',
      }}>
        <div style={{ fontSize: '4rem' }}>404</div>
        <h1 style={{ fontWeight: 700 }}>Page not found</h1>
        <a href="/dashboard" style={{ color: 'var(--primary)' }}>← Back to Dashboard</a>
      </div>
    ),
  },
]);