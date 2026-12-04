import React, { useState, useEffect } from 'react';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { updateMyProfile } from '../../api/users.api';
import styles from './ProfileSettings.module.scss';

const TOP_COMPANIES = ['Amazon', 'Google', 'Microsoft', 'TCS', 'Infosys', 'Wipro', 'Cognizant', 'Flipkart'];

const BRANCHES = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication (ECE)',
  'Electrical & Electronics (EEE)',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other',
];

const ROLES = [
  'Software Engineer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Engineer',
  'Data Engineer / Analyst',
  'DevOps Engineer',
  'QA / SDET',
];

const ProfileSettings = () => {
  const { user, refreshUser } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    branch: '',
    graduationYear: 2026,
    targetRole: 'Software Engineer',
    targetCompanies: [],
    weakTopics: [],
  });

  const [newCompanyInput, setNewCompanyInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        branch: user.branch || BRANCHES[0],
        graduationYear: user.graduationYear || 2026,
        targetRole: user.targetRole || ROLES[0],
        targetCompanies: user.targetCompanies || [],
        weakTopics: user.weakTopics || [],
      });
    }
  }, [user]);

  const handleAddCompany = (companyName) => {
    const trimmed = companyName.trim();
    if (!trimmed) return;
    if (formData.targetCompanies.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setNewCompanyInput('');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      targetCompanies: [...prev.targetCompanies, trimmed],
    }));
    setNewCompanyInput('');
  };

  const handleRemoveCompany = (companyName) => {
    setFormData((prev) => ({
      ...prev,
      targetCompanies: prev.targetCompanies.filter((c) => c !== companyName),
    }));
  };

  const handleRemoveWeakTopic = (topicName) => {
    setFormData((prev) => ({
      ...prev,
      weakTopics: prev.weakTopics.filter((t) => t !== topicName),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });

    try {
      await updateMyProfile({
        name: formData.name,
        branch: formData.branch,
        graduationYear: Number(formData.graduationYear),
        targetRole: formData.targetRole,
        targetCompanies: formData.targetCompanies,
        weakTopics: formData.weakTopics,
      });

      if (refreshUser) await refreshUser();
      setStatus({ type: 'success', message: 'Profile & placement targets updated successfully!' });
      setTimeout(() => setStatus({ type: '', message: '' }), 4000);
    } catch (err) {
      setStatus({ type: 'error', message: err.message || 'Failed to update profile.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Placement Profile & Targets</h1>
        <p>Personalize your AI prep. The system uses your target companies and weak topics to boost relevant material and calibrate mock interviews.</p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Academic Profile */}
        <div className={styles.card}>
          <h3>🎓 Academic Background</h3>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Full Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label>Email (Read-only)</label>
              <input type="email" value={formData.email} disabled />
            </div>

            <div className={styles.formGroup}>
              <label>Engineering Branch</label>
              <select
                value={formData.branch}
                onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div className={styles.formGroup}>
              <label>Graduation Year</label>
              <select
                value={formData.graduationYear}
                onChange={(e) => setFormData({ ...formData, graduationYear: Number(e.target.value) })}
              >
                {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Placement Targets */}
        <div className={styles.card}>
          <h3>🎯 Placement Targets & Preferences</h3>
          <div className={styles.formGrid}>
            <div className={`${styles.formGroup} ${styles['formGroup--full']}`}>
              <label>Target Role</label>
              <select
                value={formData.targetRole}
                onChange={(e) => setFormData({ ...formData, targetRole: e.target.value })}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div className={`${styles.formGroup} ${styles['formGroup--full']}`}>
              <label>Target Companies (Softly prioritizes interview questions & guides)</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  placeholder="Type company name (e.g., Amazon, Cisco) and press Enter"
                  value={newCompanyInput}
                  onChange={(e) => setNewCompanyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCompany(newCompanyInput);
                    }
                  }}
                />
                <button
                  type="button"
                  style={{
                    padding: '0.75rem 1.25rem',
                    background: 'var(--surface-hover)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--text)',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                  onClick={() => handleAddCompany(newCompanyInput)}
                >
                  Add
                </button>
              </div>

              {/* Tag Chips */}
              <div className={styles.tagContainer}>
                {formData.targetCompanies.map((c) => (
                  <span key={c} className={styles.tagChip}>
                    🏢 {c}
                    <button type="button" onClick={() => handleRemoveCompany(c)} title="Remove">×</button>
                  </span>
                ))}
              </div>

              {/* Quick suggestions */}
              <div className={styles.quickSuggestions}>
                <span>Suggested:</span>
                {TOP_COMPANIES.filter((c) => !formData.targetCompanies.includes(c)).slice(0, 5).map((comp) => (
                  <button key={comp} type="button" onClick={() => handleAddCompany(comp)}>
                    + {comp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Adaptive Weak Topics */}
        <div className={styles.card}>
          <h3>⚡ Adaptive Learning Areas</h3>
          <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            These topics were automatically derived from quiz scores &lt; 60% and mock interview evaluations.
            The RAG pipeline softly boosts remediation materials for these topics.
          </p>

          {formData.weakTopics.length > 0 ? (
            <div className={styles.weakTopicsList}>
              {formData.weakTopics.map((topic) => (
                <span key={topic} className={styles.weakChip}>
                  ⚠️ {topic}
                  <button
                    type="button"
                    onClick={() => handleRemoveWeakTopic(topic)}
                    title="Mark as resolved / remove"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: '0.88rem', color: '#059669', fontWeight: 600 }}>
              🎉 No weak topics detected! Keep attempting quizzes and mock interviews.
            </div>
          )}
        </div>

        {/* Action Bar */}
        <div className={styles.saveBar}>
          <div>
            {status.message && (
              <span className={`${styles.statusMsg} ${styles[`statusMsg--${status.type}`]}`}>
                {status.type === 'success' ? '✓ ' : '✕ '} {status.message}
              </span>
            )}
          </div>
          <button type="submit" className={styles.saveBtn} disabled={saving}>
            {saving ? 'Saving Changes...' : 'Save Profile Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProfileSettings;
