import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { completeOnboarding } from '../services/auth.api';
import styles from './AuthPage.module.scss';

const BRANCHES = ['CSE', 'ECE', 'EEE', 'Mechanical', 'Civil', 'IT', 'Chemical', 'Other'];
const ROLES    = ['Software Engineer', 'Data Scientist', 'ML Engineer', 'Product Manager', 'Business Analyst', 'Other'];
const POPULAR_COMPANIES = ['Google', 'Amazon', 'Microsoft', 'Infosys', 'TCS', 'Wipro', 'Accenture', 'Deloitte', 'Goldman Sachs', 'JP Morgan'];

/**
 * Onboarding — 2-step profile setup after registration.
 * Collects branch, graduation year, target companies and role.
 */
const Onboarding = () => {
  const navigate  = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    branch: '',
    graduationYear: new Date().getFullYear() + 1,
    targetRole: '',
    targetCompanies: [],
    companyInput: '',
  });

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  // Tag input helpers
  const addCompany = (name) => {
    const trimmed = name.trim();
    if (!trimmed || form.targetCompanies.includes(trimmed)) return;
    setForm((f) => ({ ...f, targetCompanies: [...f.targetCompanies, trimmed], companyInput: '' }));
  };

  const removeCompany = (name) =>
    setForm((f) => ({ ...f, targetCompanies: f.targetCompanies.filter((c) => c !== name) }));

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addCompany(form.companyInput);
    }
    if (e.key === 'Backspace' && !form.companyInput && form.targetCompanies.length) {
      removeCompany(form.targetCompanies.at(-1));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await completeOnboarding({
        branch: form.branch,
        graduationYear: Number(form.graduationYear),
        targetRole: form.targetRole,
        targetCompanies: form.targetCompanies,
      });
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      {/* Hero */}
      <div className={styles.hero}>
        <div className={styles.hero__logo}>
          <div className={styles['hero__logo-icon']}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <span className={styles['hero__logo-name']}>PlacePrep AI</span>
        </div>
        <div className={styles.hero__content}>
          <h2>Let's personalise your experience, {user?.name?.split(' ')[0] ?? 'there'} 🎉</h2>
          <p>
            We'll use this information to tailor retrieval, prompts, and quiz topics specifically for your placement goals.
          </p>
        </div>
        <div className={styles.hero__features}>
          {[
            { icon: '🎯', title: 'Targeted Retrieval', desc: 'Only content relevant to your target companies and role.' },
            { icon: '📈', title: 'Adaptive Learning', desc: 'Weak topics identified from your quiz scores and mock interviews.' },
            { icon: '🔔', title: 'Smart Suggestions', desc: 'Personalised prep checklist based on your graduation timeline.' },
          ].map(({ icon, title, desc }) => (
            <div key={title} className={styles.hero__feature}>
              <div className={styles['hero__feature-icon']}>{icon}</div>
              <div className={styles['hero__feature-text']}>
                <h4>{title}</h4>
                <p>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form panel */}
      <div className={styles['form-panel']}>
        <div className={styles['form-box']}>
          {/* Steps indicator */}
          <div className={styles.steps} aria-label="Onboarding progress">
            {[1, 2].map((s, i) => (
              <React.Fragment key={s}>
                <div
                  className={`${styles.step} ${step === s ? styles['step--active'] : step > s ? styles['step--done'] : ''}`}
                  aria-current={step === s ? 'step' : undefined}
                >
                  {step > s ? '✓' : s}
                </div>
                {i < 1 && (
                  <div className={`${styles['step-line']} ${step > s ? styles['step-line--done'] : ''}`} />
                )}
              </React.Fragment>
            ))}
          </div>

          <div className={styles['form-box__header']}>
            <h1>{step === 1 ? 'Your Academic Profile' : 'Your Placement Goals'}</h1>
            <p>{step === 1 ? 'Tell us about your college background' : 'Which companies and roles are you targeting?'}</p>
          </div>

          {error && <div className={styles['error-banner']} role="alert">⚠️ {error}</div>}

          <form className={styles.form} onSubmit={step === 2 ? handleSubmit : (e) => { e.preventDefault(); setStep(2); }}>
            {step === 1 && (
              <>
                {/* Branch */}
                <div className={styles.field}>
                  <label htmlFor="ob-branch">Branch / Department</label>
                  <div className={styles['input-wrapper']}>
                    <span className={styles['input-icon']}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" />
                      </svg>
                    </span>
                    <select
                      id="ob-branch"
                      className={styles.input}
                      style={{ paddingLeft: '2.5rem' }}
                      value={form.branch}
                      onChange={set('branch')}
                    >
                      <option value="">Select your branch…</option>
                      {BRANCHES.map((b) => <option key={b}>{b}</option>)}
                    </select>
                  </div>
                </div>

                {/* Graduation year */}
                <div className={styles.field}>
                  <label htmlFor="ob-year">Expected Graduation Year</label>
                  <div className={styles['input-wrapper']}>
                    <span className={styles['input-icon']}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </span>
                    <select
                      id="ob-year"
                      className={styles.input}
                      style={{ paddingLeft: '2.5rem' }}
                      value={form.graduationYear}
                      onChange={set('graduationYear')}
                    >
                      {[2025, 2026, 2027, 2028].map((y) => <option key={y}>{y}</option>)}
                    </select>
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                {/* Target role */}
                <div className={styles.field}>
                  <label htmlFor="ob-role">Target Role</label>
                  <div className={styles['input-wrapper']}>
                    <span className={styles['input-icon']}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                    </span>
                    <select
                      id="ob-role"
                      className={styles.input}
                      style={{ paddingLeft: '2.5rem' }}
                      value={form.targetRole}
                      onChange={set('targetRole')}
                    >
                      <option value="">Select target role…</option>
                      {ROLES.map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </div>
                </div>

                {/* Target companies tag input */}
                <div className={styles.field}>
                  <label>Target Companies</label>
                  <div className={styles['tag-input']}>
                    <div className={styles.tags}>
                      {form.targetCompanies.map((c) => (
                        <span key={c} className={styles.tag}>
                          {c}
                          <button type="button" onClick={() => removeCompany(c)} aria-label={`Remove ${c}`}>×</button>
                        </span>
                      ))}
                      <input
                        className={styles['tag-input-field']}
                        value={form.companyInput}
                        onChange={(e) => setForm((f) => ({ ...f, companyInput: e.target.value }))}
                        onKeyDown={handleKeyDown}
                        onBlur={() => addCompany(form.companyInput)}
                        placeholder={form.targetCompanies.length ? '' : 'Type a company, press Enter…'}
                        aria-label="Add target company"
                      />
                    </div>
                  </div>
                  {/* Quick-add chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginTop: '0.5rem' }}>
                    {POPULAR_COMPANIES.filter((c) => !form.targetCompanies.includes(c)).slice(0, 6).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => addCompany(c)}
                        style={{
                          background: 'var(--surface-alt)',
                          border: '1px solid var(--border)',
                          borderRadius: '9999px',
                          padding: '2px 10px',
                          fontSize: '0.75rem',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.color = 'var(--primary)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                      >
                        + {c}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              {step === 2 && (
                <button
                  type="button"
                  className={styles['submit-btn']}
                  style={{ background: 'var(--surface-alt)', color: 'var(--text)', flex: '0 0 auto', width: 'auto', padding: '0.75rem 1.5rem' }}
                  onClick={() => setStep(1)}
                >
                  ← Back
                </button>
              )}
              <button
                type="submit"
                className={styles['submit-btn']}
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? (
                  <><span className={styles.spinner} aria-hidden /> Saving…</>
                ) : step === 1 ? (
                  'Continue →'
                ) : (
                  'Start Prepping 🚀'
                )}
              </button>
            </div>

            <div className={styles.footer} style={{ marginTop: '0.75rem' }}>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.875rem' }}
                onClick={() => navigate('/dashboard', { replace: true })}
              >
                Skip for now
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
