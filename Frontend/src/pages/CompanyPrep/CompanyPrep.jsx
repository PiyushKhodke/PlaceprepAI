import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './CompanyPrep.module.scss';
import CitationChip from '../Chat/components/CitationChip';
import SourceDrawer from '../Chat/components/SourceDrawer';
import { getCompanyList, getCompanyPrep } from '../../api/company.api';

export default function CompanyPrep() {
  const navigate = useNavigate();

  const [availableCompanies, setAvailableCompanies] = useState([]);
  const [company, setCompany] = useState('Amazon');
  const [role, setRole] = useState('Software Engineer');
  const [level, setLevel] = useState('campus');
  const [isLoading, setIsLoading] = useState(false);
  const [prepData, setPrepData] = useState(null);
  const [activeTab, setActiveTab] = useState('rounds'); // 'rounds' | 'frequent' | 'likely' | 'checklist'
  const [checkedItems, setCheckedItems] = useState({});
  const [errorMessage, setErrorMessage] = useState(null);
  const [activeSource, setActiveSource] = useState(null);

  // Load distinct companies on mount
  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      const list = await getCompanyList();
      setAvailableCompanies(list);
      if (list.length > 0 && !company) {
        setCompany(list[0].company);
      }
      // Auto-load first company prep
      if (list.length > 0) {
        fetchPrep(list[0].company, 'Software Engineer', 'campus');
      }
    } catch {
      // Fallback
      fetchPrep('Amazon', 'Software Engineer', 'campus');
    }
  };

  const fetchPrep = async (comp, r, lvl) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await getCompanyPrep({
        company: comp || company,
        role: r || role,
        level: lvl || level,
      });
      setPrepData(data);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load company preparation.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    if (!company) return;
    fetchPrep(company, role, level);
  };

  const toggleCheck = (idx) => {
    setCheckedItems((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const handleCitationClick = (sourceN) => {
    const src = (prepData?.citations || []).find((c) => c.n === sourceN);
    if (src) {
      setActiveSource(src);
    }
  };

  const handleGoToMockInterview = () => {
    navigate('/interview', {
      state: {
        company: prepData?.company || company,
        role: prepData?.role || role,
      },
    });
  };

  const handleGoToChat = () => {
    navigate('/chat', {
      state: {
        query: `What are the exact coding interview patterns, questions, and expectations asked at ${prepData?.company || company} for ${prepData?.role || role}?`,
      },
    });
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>🏢 Company-Wise Interview Preparation</h1>
        <p>
          Curated round structures, frequently asked coding problems, and company-specific interview playbooks grounded in verified placement experiences.
        </p>
      </header>

      {/* Search / Filter Bar */}
      <form className={styles.searchCard} onSubmit={handleGenerate}>
        <div className={styles.inputGroup}>
          <label htmlFor="companySelect">Target Company</label>
          <select
            id="companySelect"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
          >
            {availableCompanies.map((c) => (
              <option key={c.company} value={c.company}>
                {c.company} ({c.totalChunks} verified chunks)
              </option>
            ))}
            <option value="Google">Google (General Pattern)</option>
            <option value="Microsoft">Microsoft (General Pattern)</option>
            <option value="Meta">Meta (General Pattern)</option>
          </select>
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="roleInput">Target Role</label>
          <input
            id="roleInput"
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Software Engineer, SDE Intern, Cloud Engineer"
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="levelSelect">Hiring Bar</label>
          <select
            id="levelSelect"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          >
            <option value="campus">Campus / Fresher</option>
            <option value="intern">Internship</option>
            <option value="lateral">Early Career (1-2 yrs)</option>
          </select>
        </div>

        <button type="submit" className={styles.generateBtn} disabled={isLoading}>
          {isLoading ? '⏳ Generating…' : '🔍 Generate Prep Pack'}
        </button>
      </form>

      {errorMessage && (
        <div style={{ color: 'var(--error)', background: 'hsl(0, 84%, 60%, 0.12)', padding: '0.8rem 1rem', borderRadius: '8px' }}>
          {errorMessage}
        </div>
      )}

      {/* Fallback Warning if company not in KB */}
      {prepData && !prepData.hasKbData && (
        <div className={styles.fallbackAlert}>
          <div className={styles.alertTitle}>
            <span>⚠️</span>
            <span>Unseeded Company — Generalized Industry Blueprint</span>
          </div>
          <p>
            We don't have verified placement records for <strong>{prepData.company}</strong> in the knowledge base yet.
            Below is a standard tier-1 industry guide. You can also explore verified placement records for similar top companies:
          </p>
          <div className={styles.altPills}>
            {(prepData.suggestedAlternatives || []).map((alt) => (
              <button
                key={alt}
                type="button"
                className={styles.altBtn}
                onClick={() => {
                  setCompany(alt);
                  fetchPrep(alt, role, level);
                }}
              >
                + {alt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Prep Pack View */}
      {prepData && !isLoading && (
        <>
          {/* Action Navigation Bar */}
          <div className={styles.actionBar}>
            <div>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Targeting:</span>{' '}
              <strong style={{ color: 'var(--text)', fontSize: '1.05rem' }}>
                {prepData.company} — {prepData.role}
              </strong>
            </div>

            <div className={styles.actionBtns}>
              <button
                type="button"
                className={styles.actionPracticeBtn}
                onClick={handleGoToMockInterview}
                title="Start a 1:1 timed mock interview with questions for this company"
              >
                <span>🎙️</span> Practice in Mock Interview
              </button>
              <button
                type="button"
                className={styles.actionChatBtn}
                onClick={handleGoToChat}
                title="Deep dive into specific interview patterns with the RAG assistant"
              >
                <span>💬</span> Ask Follow-up in Chat
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className={styles.tabs} aria-label="Company Prep Sections">
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'rounds' ? styles.active : ''}`}
              onClick={() => setActiveTab('rounds')}
            >
              📑 Interview Rounds ({prepData.rounds?.length || 0})
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'frequent' ? styles.active : ''}`}
              onClick={() => setActiveTab('frequent')}
            >
              ⭐ Verified Questions ({prepData.frequentQuestions?.length || 0})
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'likely' ? styles.active : ''}`}
              onClick={() => setActiveTab('likely')}
            >
              🔮 AI-Predicted Likely Questions ({prepData.likelyQuestions?.length || 0})
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'checklist' ? styles.active : ''}`}
              onClick={() => setActiveTab('checklist')}
            >
              ✅ Checklist & Insider Tips
            </button>
          </nav>

          {/* TAB 1: ROUNDS */}
          {activeTab === 'rounds' && (
            <div className={styles.roundsGrid}>
              {(prepData.rounds || []).map((round, idx) => (
                <div key={idx} className={styles.roundCard}>
                  <div className={styles.roundHeader}>
                    <h3>{round.name}</h3>
                    <span className={styles.durationBadge}>{round.durationHint}</span>
                  </div>
                  <div className={styles.roundFormat}>
                    <strong>Format:</strong> {round.format}
                  </div>
                  <div className={styles.topicsList}>
                    {(round.topics || []).map((t, tIdx) => (
                      <span key={tIdx} className={styles.topicTag}>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 2: FREQUENT QUESTIONS (from KB) */}
          {activeTab === 'frequent' && (
            <div className={styles.questionsList}>
              {(prepData.frequentQuestions || []).map((q, idx) => (
                <div key={idx} className={styles.questionCard}>
                  <div className={styles.qMeta}>
                    <span className={styles.categoryTag}>{q.category}</span>
                    {q.sourceN && (
                      <CitationChip
                        citation={{ n: q.sourceN, company: prepData.company }}
                        onClick={() => handleCitationClick(q.sourceN)}
                      />
                    )}
                  </div>
                  <p className={styles.qText}>{q.question}</p>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: LIKELY QUESTIONS (Predicted) */}
          {activeTab === 'likely' && (
            <div className={styles.questionsList}>
              {(prepData.likelyQuestions || []).map((q, idx) => (
                <div key={idx} className={styles.questionCard}>
                  <div className={styles.qMeta}>
                    <span className={styles.categoryTag} style={{ color: 'var(--accent)' }}>
                      AI-Predicted Trend
                    </span>
                  </div>
                  <p className={styles.qText}>{q.question}</p>
                  <div className={styles.qWhy}>
                    <strong>Why it's likely:</strong> {q.why}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: CHECKLIST & TIPS */}
          {activeTab === 'checklist' && (
            <div className={styles.checklistGrid}>
              <div className={styles.checklistCard}>
                <h3>🎯 Placement Readiness Checklist</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {(prepData.prepChecklist || []).map((item, idx) => {
                    const isChecked = Boolean(checkedItems[idx]);
                    return (
                      <label
                        key={idx}
                        className={`${styles.checkItem} ${isChecked ? styles.done : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCheck(idx)}
                        />
                        <span>{item}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className={styles.tipsCard}>
                <h3>💡 Insider Company Tips</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {(prepData.tips || []).map((tip, idx) => (
                    <div key={idx} className={styles.tipItem}>
                      {tip}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {isLoading && (
        <div className={styles.loadingCard}>
          <div>⚙️ Analyzing placement knowledge base and generating custom playbook…</div>
        </div>
      )}

      {/* Source Provenance Drawer */}
      <SourceDrawer
        citation={activeSource}
        onClose={() => setActiveSource(null)}
      />
    </div>
  );
}
