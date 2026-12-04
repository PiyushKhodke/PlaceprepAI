import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, Target, TrendingUp, BookOpen } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import styles from './AuthPage.module.scss';

const HERO_FEATURES = [
  { Icon: Target, title: 'Personalized Guidance', desc: 'Tailored prep based on your branch, year, and target companies.' },
  { Icon: TrendingUp, title: 'Progress Tracking', desc: 'Monitor resume scores, mock interviews, and topic mastery over time.' },
  { Icon: BookOpen, title: 'Verified Sources', desc: 'Every answer is backed by curated placement guides — not guesses.' },
];

const Register = () => {
  const navigate = useNavigate();
  const { loading, handleRegister } = useAuth();

  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const validate = () => {
    const errs = {};
    if (!form.name.trim() || form.name.trim().length < 2) errs.name = 'Name must be at least 2 characters.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (form.password.length < 8) errs.password = 'Password must be at least 8 characters.';
    if (!/[A-Z]/.test(form.password)) errs.password = 'Password must contain an uppercase letter.';
    if (!/[0-9]/.test(form.password)) errs.password = 'Password must contain a number.';
    if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const success = await handleRegister({ name: form.name, email: form.email, password: form.password });
    if (success) {
      navigate('/onboarding', { replace: true });
    } else {
      setServerError('Registration failed. This email might already be in use.');
    }
  };

  const renderField = (id, label, type, key, placeholder, icon) => (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles['input-wrapper']}>
        <span className={styles['input-icon']}>{icon}</span>
        <input
          id={id}
          type={type}
          className={`${styles.input} ${errors[key] ? styles['input--error'] : ''}`}
          value={form[key]}
          onChange={set(key)}
          placeholder={placeholder}
          aria-describedby={errors[key] ? `${id}-error` : undefined}
          aria-invalid={!!errors[key]}
        />
      </div>
      {errors[key] && (
        <span id={`${id}-error`} className={styles['field-error']} role="alert">
          ⚠ {errors[key]}
        </span>
      )}
    </div>
  );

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
          <h2>Build confidence for every step of campus placements</h2>
          <p>
            Free for students. Grounded in real placement experiences from top engineering colleges.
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
            <h1>Create your account</h1>
            <p>Start your personalized placement preparation today</p>
          </div>

          {serverError && (
            <div className={styles['error-banner']} role="alert">
              <span aria-hidden>⚠️</span> {serverError}
            </div>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {/* Name */}
            {renderField(
              'reg-name', 'Full name', 'text', 'name', 'Priya Sharma',
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
              </svg>
            )}

            {/* Email */}
            {renderField(
              'reg-email', 'Email address', 'email', 'email', 'you@college.edu',
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 01-2.06 0L2 7" />
              </svg>
            )}

            {/* Password */}
            <div className={styles.field}>
              <label htmlFor="reg-password">Password</label>
              <div className={styles['input-wrapper']}>
                <span className={styles['input-icon']}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0110 0v4" />
                  </svg>
                </span>
                <input
                  id="reg-password"
                  type={showPwd ? 'text' : 'password'}
                  className={`${styles.input} ${errors.password ? styles['input--error'] : ''}`}
                  value={form.password}
                  onChange={set('password')}
                  placeholder="Min. 8 chars with uppercase & number"
                  aria-invalid={!!errors.password}
                />
                <button type="button" className={styles['input-toggle']} onClick={() => setShowPwd((s) => !s)} aria-label="Toggle password">
                  {showPwd ? '🙈' : '👁️'}
                </button>
              </div>
              {errors.password && <span className={styles['field-error']} role="alert">⚠ {errors.password}</span>}
            </div>

            {/* Confirm password */}
            <div className={styles.field}>
              <label htmlFor="reg-confirm">Confirm password</label>
              <div className={styles['input-wrapper']}>
                <span className={styles['input-icon']}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                    <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </span>
                <input
                  id="reg-confirm"
                  type={showPwd ? 'text' : 'password'}
                  className={`${styles.input} ${errors.confirmPassword ? styles['input--error'] : ''}`}
                  value={form.confirmPassword}
                  onChange={set('confirmPassword')}
                  placeholder="Repeat your password"
                  aria-invalid={!!errors.confirmPassword}
                />
              </div>
              {errors.confirmPassword && <span className={styles['field-error']} role="alert">⚠ {errors.confirmPassword}</span>}
            </div>

            <button
              type="submit"
              className={styles['submit-btn']}
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? (
                <><span className={styles.spinner} aria-hidden /> Creating account…</>
              ) : (
                'Create Account →'
              )}
            </button>
          </form>

          <div className={styles.footer}>
            Already have an account?{' '}
            <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
