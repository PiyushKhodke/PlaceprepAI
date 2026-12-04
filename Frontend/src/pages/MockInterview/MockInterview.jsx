import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import styles from './MockInterview.module.scss';
import FeedbackButtons from '../../components/Feedback/FeedbackButtons';
import {
  startInterview,
  submitTurnAnswer,
  finishInterview,
  getInterviewHistory,
  getInterviewById,
} from '../../api/interview.api';

const DEFAULT_FOCUS_TOPICS = [
  'Data Structures & Algorithms',
  'Operating Systems',
  'DBMS & SQL',
  'System Architecture',
  'Behavioral & Leadership (STAR)',
];

const QUESTION_TIMER_SECONDS = 180; // 3 minutes per question

export default function MockInterview() {
  const location = useLocation();

  // Wizard Setup Form State
  const [company, setCompany] = useState(location.state?.company || 'Amazon');
  const [role, setRole] = useState(location.state?.role || 'Software Engineer');
  const [difficulty, setDifficulty] = useState('medium');
  const [numQuestions, setNumQuestions] = useState(5);
  const [focus, setFocus] = useState(['Data Structures & Algorithms', 'Operating Systems', 'System Architecture']);

  // Active Session State
  const [mode, setMode] = useState('setup'); // 'setup' | 'active' | 'feedback' | 'report' | 'history'
  const [interviewId, setInterviewId] = useState(null);
  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [turnFeedback, setTurnFeedback] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [report, setReport] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [errorMessage, setErrorMessage] = useState(null);

  // Timer state
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIMER_SECONDS);
  const timerRef = useRef(null);

  // Live timer interval during active question answering
  useEffect(() => {
    if (mode === 'active') {
      setTimeLeft(QUESTION_TIMER_SECONDS);
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [mode, currentTurnIndex]);

  const toggleFocusTopic = (topic) => {
    setFocus((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleStart = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const data = await startInterview({
        company,
        role,
        difficulty,
        numQuestions: Number(numQuestions),
        focus,
      });

      setInterviewId(data.interviewId);
      setCurrentTurnIndex(data.currentTurnIndex || 0);
      setTotalQuestions(data.totalQuestions || 5);
      setCurrentQuestion(data.firstQuestion);
      setAnswerText('');
      setTurnFeedback(null);
      setMode('active');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to start mock interview session.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!answerText.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    clearInterval(timerRef.current);

    try {
      const result = await submitTurnAnswer(interviewId, answerText);
      setTurnFeedback(result);
      setMode('feedback');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to evaluate answer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNextQuestion = () => {
    if (!turnFeedback) return;

    if (turnFeedback.isLastQuestion) {
      handleFinish();
    } else if (turnFeedback.nextQuestion) {
      setCurrentQuestion(turnFeedback.nextQuestion);
      setCurrentTurnIndex(turnFeedback.nextQuestion.turnIndex);
      setAnswerText('');
      setTurnFeedback(null);
      setMode('active');
    }
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const finalReport = await finishInterview(interviewId);
      setReport(finalReport);
      setMode('report');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to complete interview.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadHistory = async () => {
    try {
      const data = await getInterviewHistory();
      setHistoryList(data);
      setMode('history');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load past interviews.');
    }
  };

  const handleReviewPastSession = async (id) => {
    try {
      const session = await getInterviewById(id);
      setReport({
        overallScore: session.overallScore,
        topicScores: session.topicScores,
        strengths: session.strengths,
        weaknesses: session.weaknesses,
        improvementPlan: session.improvementPlan,
      });
      setInterviewId(session._id);
      setCompany(session.company);
      setRole(session.role);
      setMode('report');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load session details.');
    }
  };

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>🎙️ AI Mock Interview Simulator</h1>
          <p>
            Timed, turn-based technical and behavioral placement interviews with real-time feedback and rubric scoring.
          </p>
        </div>

        {mode !== 'history' ? (
          <button type="button" className={styles.historyToggleBtn} onClick={loadHistory}>
            📜 View Interview History
          </button>
        ) : (
          <button type="button" className={styles.historyToggleBtn} onClick={() => setMode('setup')}>
            ← Back to Simulator
          </button>
        )}
      </header>

      {errorMessage && (
        <div style={{ color: 'var(--error)', background: 'hsl(0, 84%, 60%, 0.12)', padding: '0.8rem 1rem', borderRadius: '8px' }}>
          {errorMessage}
        </div>
      )}

      {/* ── 1. SETUP WIZARD ── */}
      {mode === 'setup' && (
        <form className={styles.wizardCard} onSubmit={handleStart}>
          <div className={styles.wizardGrid}>
            <div className={styles.inputGroup}>
              <label htmlFor="compInput">Company</label>
              <input
                id="compInput"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Amazon, Google, TCS, Infosys"
                required
              />
            </div>

            <div className={styles.inputGroup}>
              <label htmlFor="roleInput">Target Role</label>
              <input
                id="roleInput"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Software Engineer, SDE Intern"
                required
              />
            </div>

            <div className={styles.inputGroup}>
              <label htmlFor="diffSelect">Difficulty</label>
              <select
                id="diffSelect"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="easy">Easy (Foundations & Syntax)</option>
                <option value="medium">Medium (Standard Campus Bar)</option>
                <option value="hard">Hard (Tier-1 Product / FAANG Bar)</option>
              </select>
            </div>

            <div className={styles.inputGroup}>
              <label htmlFor="qCountSelect">Number of Questions</label>
              <select
                id="qCountSelect"
                value={numQuestions}
                onChange={(e) => setNumQuestions(Number(e.target.value))}
              >
                <option value={5}>5 Questions (~15 mins)</option>
                <option value={7}>7 Questions (~20 mins)</option>
                <option value={10}>10 Questions (~30 mins)</option>
              </select>
            </div>
          </div>

          <div className={styles.inputGroup}>
            <label>Focus Placement Topics</label>
            <div className={styles.focusGrid}>
              {DEFAULT_FOCUS_TOPICS.map((topic) => {
                const isChecked = focus.includes(topic);
                return (
                  <label
                    key={topic}
                    className={`${styles.focusCheckbox} ${isChecked ? styles.checked : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleFocusTopic(topic)}
                    />
                    <span>{topic}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button type="submit" className={styles.startBtn} disabled={isSubmitting}>
            {isSubmitting ? '⚙️ Preparing Session…' : '🚀 Launch Mock Interview'}
          </button>
        </form>
      )}

      {/* ── 2. ACTIVE INTERVIEW SIMULATOR ── */}
      {(mode === 'active' || mode === 'feedback') && currentQuestion && (
        <div className={styles.simulatorCard}>
          <div className={styles.simHeader}>
            <div className={styles.progression}>
              <span className={styles.qBadge}>
                Question {currentTurnIndex + 1} of {totalQuestions}
              </span>
              <span className={styles.metaPill}>{company}</span>
              <span className={styles.metaPill}>{difficulty.toUpperCase()}</span>
            </div>

            <div
              className={`${styles.timer} ${
                timeLeft <= 30 ? styles.danger : timeLeft <= 60 ? styles.warning : ''
              }`}
            >
              <span>⏱️</span>
              <span>{formatTimer(timeLeft)}</span>
            </div>
          </div>

          {/* Question speech bubble */}
          <div className={styles.questionBubble}>
            <div className={styles.aiIcon}>🤖</div>
            <div className={styles.qBody}>
              <span className={styles.topicTag}>{currentQuestion.topic || 'Technical Question'}</span>
              <h3>{currentQuestion.question}</h3>
            </div>
          </div>

          {/* Candidate Answer input (active mode) */}
          {mode === 'active' && (
            <div className={styles.answerArea}>
              <textarea
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Type your structured answer here (explain approach, complexity, code trade-offs, or STAR situation)…"
                disabled={isSubmitting}
              />
              <div className={styles.answerFooter}>
                <span className={styles.charCount}>{answerText.length} / 4000 chars</span>
                <button
                  type="button"
                  className={styles.submitAnswerBtn}
                  onClick={handleSubmitAnswer}
                  disabled={!answerText.trim() || isSubmitting}
                >
                  {isSubmitting ? 'Evaluating…' : 'Submit Answer →'}
                </button>
              </div>
            </div>
          )}

          {/* Inline Feedback Card (feedback mode) */}
          {mode === 'feedback' && turnFeedback && (
            <div className={styles.feedbackCard}>
              <div className={styles.feedbackHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: 700, fontSize: '1rem' }}>Answer Score:</span>
                  <span
                    className={`${styles.scoreBadge} ${
                      turnFeedback.score >= 8
                        ? styles.high
                        : turnFeedback.score >= 5
                        ? styles.medium
                        : styles.low
                    }`}
                  >
                    {turnFeedback.score} / 10
                  </span>
                </div>
                <FeedbackButtons
                  messageId={interviewId || `turn_${Date.now()}`}
                  sessionId={interviewId}
                  chunkIds={turnFeedback.sources?.map((s) => s.chunkId) || []}
                  module="interview"
                />
              </div>

              <p className={styles.feedbackText}>{turnFeedback.feedback}</p>

              <div className={styles.feedbackCols}>
                <div className={styles.feedbackBox}>
                  <h4 style={{ color: 'var(--success)' }}>✓ Strengths</h4>
                  <ul>
                    {(turnFeedback.strengths || []).map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className={styles.feedbackBox}>
                  <h4 style={{ color: 'var(--warning)' }}>⚡ Improvements</h4>
                  <ul>
                    {(turnFeedback.improvements || []).map((imp, idx) => (
                      <li key={idx}>{imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {turnFeedback.modelAnswerHint && (
                <div className={styles.modelAnswerBox}>
                  <h4>
                    {turnFeedback.score < 4 ? '📖 Full Model Answer' : '💡 Key Points & Optimization Hint'}
                  </h4>
                  <p>{turnFeedback.modelAnswerHint}</p>
                </div>
              )}

              <button
                type="button"
                className={styles.nextActionBtn}
                onClick={handleNextQuestion}
                disabled={isSubmitting}
              >
                {turnFeedback.isLastQuestion
                  ? isSubmitting
                    ? 'Synthesizing…'
                    : 'Finish Interview & View Report →'
                  : 'Next Question →'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── 3. FINAL PERFORMANCE REPORT ── */}
      {mode === 'report' && report && (
        <div className={styles.reportCard}>
          <div className={styles.reportHero}>
            <div className={styles.overallGauge}>
              <span className={styles.bigScore}>{report.overallScore}%</span>
              <span className={styles.label}>Overall Score</span>
            </div>

            <div className={styles.topicBarsGrid}>
              <h3>Topic-Wise Performance</h3>
              {(report.topicScores || []).map((ts, idx) => (
                <div key={idx} className={styles.topicBarItem}>
                  <div className={styles.tbHeader}>
                    <span>{ts.topic}</span>
                    <span>{ts.score}%</span>
                  </div>
                  <div className={styles.tbTrack}>
                    <div
                      className={styles.tbFill}
                      style={{
                        width: `${ts.score}%`,
                        backgroundColor:
                          ts.score >= 80
                            ? 'var(--success)'
                            : ts.score >= 60
                            ? 'var(--warning)'
                            : 'var(--error)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.weakUpdateBanner}>
            ✓ Updated your Adaptive Learning Profile: Topics scored below 60% are flagged in your Weak Topics dashboard for targeted revision.
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div style={{ background: 'var(--surface-2)', padding: '1.25rem', borderRadius: '1rem' }}>
              <h4 style={{ color: 'var(--success)', margin: '0 0 0.5rem' }}>✓ What You Did Well</h4>
              <ul style={{ margin: 0, paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.9rem' }}>
                {(report.strengths || []).map((st, i) => (
                  <li key={i}>{st}</li>
                ))}
              </ul>
            </div>

            <div style={{ background: 'var(--surface-2)', padding: '1.25rem', borderRadius: '1rem' }}>
              <h4 style={{ color: 'var(--error)', margin: '0 0 0.5rem' }}>⚠ Weak Areas Identified</h4>
              <ul style={{ margin: 0, paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.9rem' }}>
                {(report.weaknesses || []).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className={styles.planCard}>
            <h3>🎯 Targeted Improvement Plan</h3>
            <ol>
              {(report.improvementPlan || []).map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '0.5rem' }}>
            <button
              type="button"
              className={styles.startBtn}
              onClick={() => {
                setMode('setup');
                setReport(null);
              }}
            >
              🔄 Start Another Interview
            </button>
            <button
              type="button"
              className={styles.historyToggleBtn}
              onClick={loadHistory}
            >
              📜 View Past History
            </button>
          </div>
        </div>
      )}

      {/* ── 4. HISTORY VIEW ── */}
      {mode === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3>Past Mock Interviews ({historyList.length})</h3>

          {historyList.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
              No mock interviews completed yet.
            </div>
          ) : (
            historyList.map((item) => (
              <div
                key={item._id}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '1rem 1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}
              >
                <div>
                  <strong style={{ fontSize: '1rem', color: 'var(--text)' }}>
                    {item.company} — {item.role}
                  </strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    {item.questionCount} questions • {item.difficulty.toUpperCase()} •{' '}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div
                    style={{
                      fontFamily: 'monospace',
                      fontWeight: 800,
                      fontSize: '1.1rem',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '9999px',
                      background: item.overallScore >= 70 ? 'hsl(142, 71%, 45%, 0.12)' : 'hsl(38, 92%, 55%, 0.12)',
                      color: item.overallScore >= 70 ? 'var(--success)' : 'var(--warning)',
                    }}
                  >
                    {item.overallScore}%
                  </div>

                  <button
                    type="button"
                    className={styles.historyToggleBtn}
                    onClick={() => handleReviewPastSession(item._id)}
                  >
                    Review Report
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
