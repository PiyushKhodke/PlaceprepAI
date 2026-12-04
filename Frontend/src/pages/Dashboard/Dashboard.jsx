import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  FileText,
  Mic,
  MessageSquare,
  Building2,
  ArrowRight,
  SlidersHorizontal,
  Sparkles,
  Flame,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Target,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { getProgressSummary, getProgressRecommendations } from '../../api/progress.api';
import styles from './Dashboard.module.scss';

const formatDate = (isoStr) => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const getGreetingTime = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const QUICK_ACTIONS = [
  {
    to: '/resume',
    title: 'Review my resume',
    desc: 'Check ATS compatibility, keyword gaps, and bullet impact.',
    Icon: FileText,
    tone: 'primary',
  },
  {
    to: '/interview',
    title: 'Practice an interview',
    desc: 'Run a realistic technical or HR session with feedback.',
    Icon: Mic,
    tone: 'secondary',
  },
  {
    to: '/chat',
    title: 'Ask prep advisor',
    desc: 'Get cited answers from verified placement guides.',
    Icon: MessageSquare,
    tone: 'accent',
  },
  {
    to: '/company',
    title: 'Explore company guides',
    desc: 'Study role blueprints and past interview patterns.',
    Icon: Building2,
    tone: 'neutral',
  },
];

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      setLoading(true);
      setError('');
      try {
        const [sumData, recData] = await Promise.all([
          getProgressSummary(),
          getProgressRecommendations(),
        ]);
        if (isMounted) {
          setSummary(sumData);
          setRecommendations(recData);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Unable to load your career progress right now.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadDashboardData();
    return () => { isMounted = false; };
  }, []);

  const firstName = user?.name ? user.name.split(' ')[0] : 'there';

  const calendarDays = React.useMemo(() => {
    const days = [];
    const today = new Date();
    const activeSet = new Set(summary?.activityStreak?.activityDates || []);

    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      const isoKey = d.toISOString().slice(0, 10);
      days.push({
        date: isoKey,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        isActive: activeSet.has(isoKey),
      });
    }
    return days;
  }, [summary?.activityStreak?.activityDates]);

  const quizChartData = (summary?.quizAccuracyOverTime || []).map((q, idx) => ({
    name: `#${idx + 1}`,
    accuracy: q.percentScore,
    date: formatDate(q.date),
    topic: q.topic,
  }));

  const topicBarData = (summary?.topicAccuracy || []).map((t) => ({
    topic: t.topic,
    accuracy: t.accuracy,
    total: t.totalQuestions,
    correct: t.correctQuestions,
  }));

  const interviewChartData = (summary?.interviewTrend || []).map((it, idx) => ({
    name: `${it.company || 'Mock'} #${idx + 1}`,
    score: it.overallScore,
    date: formatDate(it.date),
    company: it.company,
  }));

  const resumeChartData = (summary?.resumeTrend || []).map((rt, idx) => ({
    name: `v${idx + 1}`,
    score: rt.atsScore,
    date: formatDate(rt.date),
    role: rt.targetRole || 'General',
  }));

  const recentResumes = [...(summary?.resumeTrend || [])].reverse().slice(0, 4);
  const latestAts = summary?.totals?.latestAtsScore ?? null;
  const bestAts = summary?.totals?.bestAtsScore ?? null;
  const resumesCount = summary?.totals?.resumesAnalyzed ?? 0;

  const handleWeakTopicClick = (topic) => {
    navigate(`/chat?action=quiz&topic=${encodeURIComponent(topic)}`);
  };

  if (loading && !summary) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.spinner} />
        <p>Preparing your career workspace…</p>
      </div>
    );
  }

  return (
    <div className={styles.dashboard}>
      {/* Welcoming Greeting */}
      <section className={styles.heroHeader}>
        <div className={styles.greeting}>
          <span className={styles.eyebrow}>Career Workspace</span>
          <h1>{getGreetingTime()}, {firstName}</h1>
          <p>
            {summary?.user?.targetRole
              ? `You're preparing for ${summary.user.targetRole}${
                  summary.user.targetCompanies?.length
                    ? ` at ${summary.user.targetCompanies.join(', ')}`
                    : ''
                }. Steady, focused steps each day build real confidence.`
              : 'Set your target role and companies to tailor your resume reviews, practice quizzes, and mock interviews.'}
          </p>
        </div>

        <div className={styles.headerActions}>
          <Link to="/profile" className={styles.secondaryBtn}>
            <SlidersHorizontal size={15} />
            <span>Career Goals</span>
          </Link>
          <Link to="/resume" className={styles.primaryBtn}>
            <Upload size={15} />
            <span>Analyze Resume</span>
          </Link>
        </div>
      </section>

      {error && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Quick Action Cards */}
      <section className={styles.quickGrid} aria-label="Quick actions">
        {QUICK_ACTIONS.map(({ to, title, desc, Icon, tone }) => (
          <Link key={to} to={to} className={styles.quickCard}>
            <div className={`${styles.quickIcon} ${styles[`quickIcon--${tone}`]}`}>
              <Icon size={19} strokeWidth={1.9} />
            </div>
            <div className={styles.quickBody}>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
            <ArrowRight size={16} className={styles.quickArrow} />
          </Link>
        ))}
      </section>

      {/* Resume Summary + Key Metrics Row */}
      <section className={styles.overviewGrid}>
        {/* Featured Resume ATS Overview Card */}
        <div className={styles.resumeSummaryCard}>
          <div className={styles.cardTop}>
            <div>
              <span className={styles.cardEyebrow}>Resume Readiness</span>
              <h2>ATS Score Overview</h2>
            </div>
            <Link to="/resume" className={styles.textLink}>
              Open Studio <ArrowRight size={14} />
            </Link>
          </div>

          <div className={styles.atsShowcase}>
            <div className={styles.atsScoreRing}>
              <span className={styles.atsNumber}>
                {latestAts !== null ? latestAts : '—'}
              </span>
              <span className={styles.atsOutOf}>
                {latestAts !== null ? 'out of 100' : 'Not scored'}
              </span>
            </div>

            <div className={styles.atsDetails}>
              <div className={styles.atsMetaRow}>
                <span>Best Score</span>
                <strong>{bestAts ? `${bestAts}/100` : '—'}</strong>
              </div>
              <div className={styles.atsMetaRow}>
                <span>Versions Reviewed</span>
                <strong>{resumesCount}</strong>
              </div>
              <div className={styles.atsProgressWrap}>
                <div className={styles.atsProgressLabel}>
                  <span>Target Benchmark (80+)</span>
                  <span>{latestAts ? `${Math.min(100, latestAts)}%` : '0%'}</span>
                </div>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressFill}
                    style={{ width: `${latestAts ? Math.min(100, latestAts) : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Recent Resume Activity */}
          <div className={styles.recentActivity}>
            <div className={styles.subHeader}>Recent Resume Activity</div>
            {recentResumes.length > 0 ? (
              <ul className={styles.activityList}>
                {recentResumes.map((item, idx) => (
                  <li key={idx} className={styles.activityItem}>
                    <div className={styles.activityInfo}>
                      <FileText size={15} className={styles.activityIcon} />
                      <div>
                        <span className={styles.activityRole}>
                          {item.targetRole || 'General Role'}
                        </span>
                        <span className={styles.activityDate}>{formatDate(item.date)}</span>
                      </div>
                    </div>
                    <span
                      className={`${styles.scorePill} ${
                        item.atsScore >= 80
                          ? styles['scorePill--good']
                          : item.atsScore >= 60
                          ? styles['scorePill--mid']
                          : styles['scorePill--low']
                      }`}
                    >
                      {item.atsScore}/100
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.emptyInline}>
                <span>No resumes reviewed yet. Upload your draft to get actionable feedback.</span>
                <Link to="/resume">Upload resume →</Link>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Compact Metric Cards + Focus Topics */}
        <div className={styles.metricsColumn}>
          <div className={styles.kpiRow}>
            <div className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>Practice Quizzes</span>
                <span className={styles.kpiBadge}>{summary?.totals?.avgQuizAccuracy || 0}% avg</span>
              </div>
              <div className={styles.kpiValue}>{summary?.totals?.quizzesTaken ?? 0}</div>
              <div className={styles.kpiSub}>
                {summary?.totals?.questionsAnswered ?? 0} questions answered
              </div>
            </div>

            <div className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>Mock Interviews</span>
                <span className={styles.kpiBadge}>{summary?.totals?.avgInterviewScore || 0}/100 avg</span>
              </div>
              <div className={styles.kpiValue}>{summary?.totals?.mockInterviewsTaken ?? 0}</div>
              <div className={styles.kpiSub}>Completed sessions</div>
            </div>

            <div className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>Prep Streak</span>
                <span className={`${styles.kpiBadge} ${styles['kpiBadge--warm']}`}>
                  <Flame size={12} /> {summary?.activityStreak?.activeDaysLast30 || 0}d / 30d
                </span>
              </div>
              <div className={styles.kpiValue}>
                {summary?.activityStreak?.currentStreak ?? 0} <span>days</span>
              </div>
              <div className={styles.kpiSub}>Consistent daily effort</div>
            </div>
          </div>

          {/* Focus Topics */}
          <div className={styles.focusCard}>
            <div className={styles.focusHeader}>
              <div>
                <h3>Areas to Strengthen</h3>
                <p>Topics from recent quizzes or interviews where a short review will help most.</p>
              </div>
              <Target size={18} className={styles.mutedIcon} />
            </div>

            {summary?.weakTopics?.length > 0 ? (
              <div className={styles.chipsContainer}>
                {summary.weakTopics.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    className={styles.topicChip}
                    onClick={() => handleWeakTopicClick(topic)}
                    title={`Practice ${topic}`}
                  >
                    <span>{topic}</span>
                    <span className={styles.chipCta}>Practice →</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className={styles.allClearBox}>
                <CheckCircle2 size={17} />
                <span>You're on track — no weak topics flagged right now.</span>
              </div>
            )}
          </div>

          {/* 30-Day Activity Streak Calendar */}
          <div className={styles.streakCard}>
            <div className={styles.streakHeader}>
              <h3>30-Day Consistency</h3>
              <span>{summary?.activityStreak?.activeDaysLast30 || 0} active days</span>
            </div>
            <div className={styles.calendarGrid}>
              {calendarDays.map((d) => (
                <div
                  key={d.date}
                  className={`${styles.dayBox} ${d.isActive ? styles['dayBox--active'] : ''}`}
                  title={`${d.label}: ${d.isActive ? 'Active' : 'No activity'}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Career Improvement Suggestions */}
      {recommendations.length > 0 && (
        <section className={styles.recSection}>
          <div className={styles.sectionHeader}>
            <div>
              <h2>Career Improvement Suggestions</h2>
              <p>Tailored next steps based on your recent activity and target role.</p>
            </div>
            <Sparkles size={18} className={styles.mutedIcon} />
          </div>
          <div className={styles.recGrid}>
            {recommendations.map((rec, idx) => (
              <div key={idx} className={styles.recCard}>
                <div className={styles.recTop}>
                  <span className={`${styles.recBadge} ${styles[`recBadge--${rec.priority}`]}`}>
                    {rec.priority} priority • {rec.type.replace('_', ' ')}
                  </span>
                  <h4>{rec.title}</h4>
                  <p>{rec.description}</p>
                </div>
                <Link to={rec.actionUrl} className={styles.recAction}>
                  <span>Continue</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Progress Charts Grid */}
      <section className={styles.chartsSection}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>Performance Trends</h2>
            <p>Track how your resume, interview, and topic scores evolve over time.</p>
          </div>
          <TrendingUp size={18} className={styles.mutedIcon} />
        </div>

        <div className={styles.chartsGrid}>
          {/* 1. Resume ATS Score Progress */}
          <div className={styles.chartCard}>
            <div className={styles.chartHeader}>
              <h3>Resume ATS Evolution</h3>
              <span>Goal: 80+</span>
            </div>
            <div className={styles.chartWrapper}>
              {resumeChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={resumeChartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [`${val}/100`, 'ATS Score']}
                    />
                    <ReferenceLine y={80} stroke="#2E8B63" strokeDasharray="3 3" />
                    <Line type="monotone" dataKey="score" stroke="#334B85" strokeWidth={2.5} dot={{ r: 4, fill: '#334B85' }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className={styles.chartEmpty}>
                  Upload a resume in Resume Studio to see your score progression.
                </div>
              )}
            </div>
          </div>

          {/* 2. Mock Interview Score Trajectory */}
          <div className={styles.chartCard}>
            <div className={styles.chartHeader}>
              <h3>Mock Interview Trajectory</h3>
              <span>Out of 100</span>
            </div>
            <div className={styles.chartWrapper}>
              {interviewChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={interviewChartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [`${val}/100`, 'Score']}
                    />
                    <Line type="monotone" dataKey="score" stroke="#2E8B63" strokeWidth={2.5} dot={{ r: 4, fill: '#2E8B63' }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className={styles.chartEmpty}>
                  Complete a mock interview to track your communication and technical scores.
                </div>
              )}
            </div>
          </div>

          {/* 3. Quiz Accuracy Over Time */}
          <div className={styles.chartCard}>
            <div className={styles.chartHeader}>
              <h3>Quiz Accuracy Over Time</h3>
              <span>Goal: 80%+</span>
            </div>
            <div className={styles.chartWrapper}>
              {quizChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={quizChartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [`${val}%`, 'Accuracy']}
                    />
                    <ReferenceLine y={80} stroke="#2E8B63" strokeDasharray="3 3" />
                    <Line type="monotone" dataKey="accuracy" stroke="#7186B8" strokeWidth={2.5} dot={{ r: 4, fill: '#7186B8' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className={styles.chartEmpty}>
                  No quiz attempts recorded yet.
                </div>
              )}
            </div>
          </div>

          {/* 4. Topic-Wise Accuracy Breakdown */}
          <div className={styles.chartCard}>
            <div className={styles.chartHeader}>
              <h3>Topic Mastery</h3>
              <span>By subject</span>
            </div>
            <div className={styles.chartWrapper}>
              {topicBarData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topicBarData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="topic" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [`${val}%`, 'Accuracy']}
                    />
                    <ReferenceLine y={70} stroke="#C78223" strokeDasharray="3 3" />
                    <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                      {topicBarData.map((entry, index) => {
                        const color = entry.accuracy >= 80 ? '#2E8B63' : entry.accuracy >= 60 ? '#7186B8' : '#C78223';
                        return <Cell key={`cell-${index}`} fill={color} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className={styles.chartEmpty}>
                  Take topic quizzes to see your subject-by-subject breakdown.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
