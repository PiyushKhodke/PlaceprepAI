import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, FileText, Building2, MessageSquare } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import styles from './AuthPage.module.scss';

const HERO_FEATURES = [
  { Icon: FileText, title: 'Resume Studio', desc: 'Get an ATS compatibility check, keyword gaps, and clear bullet rewrites.' },
  { Icon: MessageSquare, title: 'Grounded Prep Advisor', desc: 'Every answer is backed by real placement guides and interview archives.' },
  { Icon: Building2, title: 'Company Blueprints', desc: 'Curated preparation paths for TCS, Infosys, Google, Amazon & more.' },
];

const Login = () => {
  const navigate = useNavigate();
  const { loading, handleLogin } = useAuth();

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }
    const success = await handleLogin({ email, password });
    if (success) {
      navigate('/dashboard', { replace: true });
    } else {
      setError('Invalid email or password. Please try again.');
    }
  };

  return (
    <div className={styles.page}>
      {/* ── Hero Panel ── */}
      <div className={styles.hero}>
        <div className={styles.hero__logo}>
          <div className={styles['hero__logo-icon']}>
            <Compass size={20} strokeWidth={2.2} />
          </div>
          <span className={styles['hero__logo-name']}>PlacePrep</span>
        </div>

        <div className={styles.hero__content}>
          <h2>Your calm, focused companion for campus placements</h2>
          <p>
            Prepare with clarity. Review your resume, practice interviews, and get reliable answers in one place.
          </p>
        </div>

        <div className={styles.hero__features}>
          {HERO_FEATURES.map(({ Icon, title, desc }) => (
            <div key={title} className={styles.hero__feature}>
              <div className={styles['hero__feature-icon']}>
                <Icon size={18} strokeWidth={1.9} />
              </div>
              <div className={styles['hero__feature-text']}>
                <h4>{title}</h4>
                <p>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Form Panel ── */}
      <div className={styles['form-panel']}>
        <div className={styles['form-box']}>
          <div className={styles['form-box__header']}>
            <h1>Welcome back</h1>
            <p>Sign in to continue your placement preparation</p>
          </div>

          {error && (
            <div className={styles['error-banner']} role="alert">
              <span aria-hidden>⚠️</span> {error}
            </div>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {/* Email */}
            <div className={styles.field}>
              <label htmlFor="login-email">Email address</label>
              <div className={styles['input-wrapper']}>
                <span className={styles['input-icon']}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 01-2.06 0L2 7" />
                  </svg>
                </span>
                <input
                  id="login-email"
                  type="email"
                  className={styles.input}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className={styles.field}>
              <label htmlFor="login-password">Password</label>
              <div className={styles['input-wrapper']}>
                <span className={styles['input-icon']}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0110 0v4" />
                  </svg>
                </span>
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  className={styles.input}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className={styles['input-toggle']}
                  onClick={() => setShowPwd((s) => !s)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              className={styles['submit-btn']}
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? (
                <><span className={styles.spinner} aria-hidden /> Signing in…</>
              ) : (
                'Sign In →'
              )}
            </button>
          </form>

          <div className={styles.footer}>
            Don&apos;t have an account?{' '}
            <Link to="/register">Create one free</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
