import React, { useState, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  UploadCloud,
  FileCheck2,
  FileText,
  History,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  GraduationCap,
  Briefcase,
  Code2,
  Award,
  KeyRound,
  X,
  Check,
} from 'lucide-react';
import styles from './Resume.module.scss';
import ScoreGauge from './components/ScoreGauge';
import RubricBars from './components/RubricBars';
import DeterministicStats from './components/DeterministicStats';
import SuggestionsList from './components/SuggestionsList';
import ResumeHistory from './components/ResumeHistory';
import SourceDrawer from '../Chat/components/SourceDrawer';
import {
  analyzeResume,
  getResumeHistory,
  getResumeById,
  deleteResume,
} from '../../api/resume.api';

const PROGRESS_STEPS = [
  { title: 'Reading your document', desc: 'Extracting text and layout structure' },
  { title: 'Identifying skills & experience', desc: 'Mapping projects, education, and keywords' },
  { title: 'Checking placement benchmarks', desc: 'Comparing against role expectations' },
  { title: 'Preparing tailored feedback', desc: 'Writing actionable bullet improvements' },
];

const formatEntityItem = (item) => {
  if (!item) return null;
  if (typeof item === 'string') return { title: item, subtitle: '' };
  const title = item.title || item.role || item.degree || item.name || item.company || item.institution || '';
  const parts = [item.company, item.institution, item.duration || item.year, item.description]
    .filter((v) => v && v !== title);
  return {
    title: title || JSON.stringify(item),
    subtitle: parts.join(' • '),
  };
};

export default function Resume() {
  const [activeTab, setActiveTab] = useState('analyze'); // 'analyze' | 'history'
  const [file, setFile] = useState(null);
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [targetCompany, setTargetCompany] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [errorMessage, setErrorMessage] = useState(null);
  const [activeSource, setActiveSource] = useState(null);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/msword': ['.doc'],
      'text/plain': ['.txt'],
    },
    maxSize: 5 * 1024 * 1024,
    multiple: false,
    onDrop: (acceptedFiles, rejectedFiles) => {
      setErrorMessage(null);
      if (rejectedFiles.length > 0) {
        const error = rejectedFiles[0].errors[0];
        if (error.code === 'file-too-large') {
          setErrorMessage('File is larger than 5 MB. Please upload a smaller resume.');
        } else {
          setErrorMessage(error.message || 'Unsupported file format. Please upload PDF, DOCX, or TXT.');
        }
        return;
      }
      if (acceptedFiles.length > 0) {
        setFile(acceptedFiles[0]);
      }
    },
  });

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory();
    }
  }, [activeTab]);

  const loadHistory = async () => {
    try {
      const data = await getResumeHistory();
      setHistoryList(data);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load resume history.');
    }
  };

  const handleStartAnalysis = async () => {
    if (!file || isAnalyzing) return;

    setIsAnalyzing(true);
    setErrorMessage(null);
    setCurrentStepIdx(0);

    const stepInterval = setInterval(() => {
      setCurrentStepIdx((prev) => (prev < PROGRESS_STEPS.length - 1 ? prev + 1 : prev));
    }, 1800);

    try {
      const formData = new FormData();
      formData.append('resume', file);
      if (targetRole) formData.append('targetRole', targetRole);
      if (targetCompany) formData.append('targetCompany', targetCompany);

      const result = await analyzeResume(formData);
      clearInterval(stepInterval);
      setAnalysisResult(result);
    } catch (err) {
      clearInterval(stepInterval);
      setErrorMessage(err.message || 'Failed to analyze resume. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectHistoryItem = async (id) => {
    try {
      const record = await getResumeById(id);
      setAnalysisResult(record);
      setActiveTab('analyze');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load report.');
    }
  };

  const handleDeleteHistoryItem = async (id) => {
    try {
      await deleteResume(id);
      setHistoryList((prev) => prev.filter((item) => item._id !== id));
      if (analysisResult?._id === id) {
        setAnalysisResult(null);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete record.');
    }
  };

  const handleCitationClick = (sourceN) => {
    const src = (analysisResult?.retrievedSources || []).find((s) => s.n === sourceN);
    if (src) {
      setActiveSource(src);
    }
  };

  const entities = analysisResult?.entities || {};
  const skills = entities.skills || [];
  const experienceItems = (entities.experience || []).map(formatEntityItem).filter(Boolean);
  const projectItems = (entities.projects || []).map(formatEntityItem).filter(Boolean);
  const educationItems = (entities.education || []).map(formatEntityItem).filter(Boolean);
  const certifications = entities.certifications || [];
  const progressPercent = Math.round(((currentStepIdx + 1) / PROGRESS_STEPS.length) * 100);

  return (
    <div className={styles.page}>
      {/* Page Header */}
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Resume Studio</span>
          <h1>Resume Review & ATS Check</h1>
          <p>
            See how well your resume communicates your skills, quantify your impact, and align with the role you want.
          </p>
        </div>

        <nav className={styles.tabs} aria-label="Resume Studio Tabs">
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'analyze' ? styles.active : ''}`}
            onClick={() => setActiveTab('analyze')}
          >
            <FileText size={16} />
            <span>Analyze Resume</span>
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'history' ? styles.active : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={16} />
            <span>History & Trends</span>
          </button>
        </nav>
      </header>

      {errorMessage && (
        <div className={styles.errorBanner} role="alert">
          <div className={styles.errorContent}>
            <AlertTriangle size={17} />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            className={styles.dismissBtn}
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* TAB 1: ANALYZE */}
      {activeTab === 'analyze' && (
        <>
          {/* Upload View */}
          {!analysisResult && !isAnalyzing && (
            <div className={styles.uploadLayout}>
              <div className={styles.uploadCard}>
                <div
                  {...getRootProps()}
                  className={`${styles.dropzone} ${isDragActive ? styles.dragActive : ''} ${file ? styles.hasFile : ''}`}
                >
                  <input {...getInputProps()} />
                  <div className={styles.dropIconWrap}>
                    {file ? <FileCheck2 size={28} /> : <UploadCloud size={28} />}
                  </div>
                  <h3 className={styles.dropTitle}>
                    {file ? file.name : isDragActive ? 'Drop your resume here' : 'Drop your resume here, or browse'}
                  </h3>
                  <p className={styles.dropSubtitle}>
                    {file
                      ? `${(file.size / 1024).toFixed(0)} KB • Ready for review`
                      : 'Supports PDF, Word (.docx, .doc), and TXT up to 5 MB'}
                  </p>
                  {file && (
                    <button
                      type="button"
                      className={styles.clearFileBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFile(null);
                      }}
                    >
                      <X size={14} /> Remove file
                    </button>
                  )}
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.inputGroup}>
                    <label htmlFor="targetRoleInput">Target Role</label>
                    <input
                      id="targetRoleInput"
                      type="text"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      placeholder="e.g. Software Engineer, Data Analyst, Product Intern"
                    />
                  </div>

                  <div className={styles.inputGroup}>
                    <label htmlFor="targetCompanyInput">Target Company (Optional)</label>
                    <input
                      id="targetCompanyInput"
                      type="text"
                      value={targetCompany}
                      onChange={(e) => setTargetCompany(e.target.value)}
                      placeholder="e.g. Amazon, Google, TCS, Infosys"
                    />
                  </div>
                </div>

                <div className={styles.uploadFooter}>
                  <span className={styles.privacyNote}>
                    Your resume is reviewed privately for your account.
                  </span>
                  <button
                    type="button"
                    className={styles.analyzeBtn}
                    onClick={handleStartAnalysis}
                    disabled={!file}
                  >
                    <span>Review My Resume</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>

              {/* Friendly checklist beside upload */}
              <aside className={styles.guideCard}>
                <h3>What we look at</h3>
                <p>Every review checks both recruiter readability and ATS parsing.</p>
                <ul className={styles.guideList}>
                  <li>
                    <CheckCircle2 size={16} />
                    <div>
                      <strong>ATS Compatibility</strong>
                      <span>Single-column flow, clear headings, and parseable text.</span>
                    </div>
                  </li>
                  <li>
                    <CheckCircle2 size={16} />
                    <div>
                      <strong>Skills & Keywords</strong>
                      <span>Role-specific technologies and missing terminology.</span>
                    </div>
                  </li>
                  <li>
                    <CheckCircle2 size={16} />
                    <div>
                      <strong>Impactful Bullets</strong>
                      <span>Action verbs and measurable outcomes you can copy right in.</span>
                    </div>
                  </li>
                </ul>
              </aside>
            </div>
          )}

          {/* Friendly Loading State */}
          {isAnalyzing && (
            <div className={styles.progressCard}>
              <div className={styles.progressHeader}>
                <div className={styles.pulseDot} />
                <div>
                  <h2>Reviewing your resume…</h2>
                  <p>This usually takes a few seconds. Hang tight!</p>
                </div>
              </div>

              <div className={styles.progressBarWrap}>
                <div className={styles.progressTrack}>
                  <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
                </div>
                <span className={styles.progressPct}>{progressPercent}%</span>
              </div>

              <div className={styles.stepIndicators}>
                {PROGRESS_STEPS.map((step, idx) => {
                  const isDone = idx < currentStepIdx;
                  const isActive = idx === currentStepIdx;
                  return (
                    <div
                      key={idx}
                      className={`${styles.stepItem} ${isDone ? styles.completed : ''} ${isActive ? styles.active : ''}`}
                    >
                      <span className={styles.stepMarker}>
                        {isDone ? <Check size={14} /> : idx + 1}
                      </span>
                      <div>
                        <div className={styles.stepTitle}>{step.title}</div>
                        <div className={styles.stepDesc}>{step.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Structured Analysis Results */}
          {analysisResult && !isAnalyzing && (
            <div className={styles.resultView}>
              {/* Result Top Bar */}
              <div className={styles.resultTopBar}>
                <div className={styles.resultMeta}>
                  <h2>{analysisResult.originalFileName || 'Resume Analysis'}</h2>
                  <div className={styles.metaBadges}>
                    <span className={styles.metaPill}>
                      Role: {analysisResult.targetRole || 'Software Engineer'}
                    </span>
                    {analysisResult.targetCompany && (
                      <span className={styles.metaPill}>
                        Company: {analysisResult.targetCompany}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.resetBtn}
                  onClick={() => {
                    setAnalysisResult(null);
                    setFile(null);
                  }}
                >
                  <RotateCcw size={15} />
                  <span>Analyze Another Resume</span>
                </button>
              </div>

              {/* 1. Overall Score & ATS Compatibility */}
              <section className={styles.scoreBanner}>
                <div className={styles.scoreLeft}>
                  <ScoreGauge score={analysisResult.atsScore} />
                </div>
                <div className={styles.scoreRight}>
                  <div className={styles.sectionHeading}>
                    <h3>ATS Compatibility Breakdown</h3>
                    <p>How your resume performs across key recruiter and parser dimensions.</p>
                  </div>
                  <RubricBars breakdown={analysisResult.scoringBreakdown || {}} />
                </div>
              </section>

              {/* 2. Document Metrics */}
              <DeterministicStats metrics={analysisResult.deterministicMetrics || {}} />

              {/* 3. Skills, Experience & Education Analysis */}
              <section className={styles.structuredGrid}>
                {/* Skills Analysis */}
                <div className={styles.analysisCard}>
                  <div className={styles.cardHeaderRow}>
                    <div className={styles.cardTitleGroup}>
                      <Code2 size={18} className={styles.cardIcon} />
                      <h3>Skills Analysis</h3>
                    </div>
                    <span className={styles.countBadge}>{skills.length} detected</span>
                  </div>
                  {skills.length > 0 ? (
                    <div className={styles.skillsWrap}>
                      {skills.map((skill, idx) => (
                        <span key={idx} className={styles.skillPill}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.emptyText}>
                      No explicit technical skills section was detected. Consider adding a dedicated Skills section.
                    </p>
                  )}
                </div>

                {/* Education & Certifications */}
                <div className={styles.analysisCard}>
                  <div className={styles.cardHeaderRow}>
                    <div className={styles.cardTitleGroup}>
                      <GraduationCap size={18} className={styles.cardIcon} />
                      <h3>Education & Certifications</h3>
                    </div>
                    <span className={styles.countBadge}>
                      {educationItems.length + certifications.length} items
                    </span>
                  </div>
                  {educationItems.length > 0 || certifications.length > 0 ? (
                    <div className={styles.entityList}>
                      {educationItems.map((edu, idx) => (
                        <div key={`edu-${idx}`} className={styles.entityItem}>
                          <strong>{edu.title}</strong>
                          {edu.subtitle && <span>{edu.subtitle}</span>}
                        </div>
                      ))}
                      {certifications.length > 0 && (
                        <div className={styles.certRow}>
                          <Award size={14} />
                          <span>Certifications: {certifications.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className={styles.emptyText}>
                      Make sure your degree, institution, and graduation year are clearly listed near the top or bottom.
                    </p>
                  )}
                </div>

                {/* Experience & Projects Analysis */}
                <div className={`${styles.analysisCard} ${styles.fullSpanCard}`}>
                  <div className={styles.cardHeaderRow}>
                    <div className={styles.cardTitleGroup}>
                      <Briefcase size={18} className={styles.cardIcon} />
                      <h3>Experience & Projects Analysis</h3>
                    </div>
                    <span className={styles.countBadge}>
                      {experienceItems.length} roles • {projectItems.length} projects
                    </span>
                  </div>
                  {experienceItems.length > 0 || projectItems.length > 0 ? (
                    <div className={styles.expColumns}>
                      {experienceItems.length > 0 && (
                        <div className={styles.expBlock}>
                          <h4>Work & Internships</h4>
                          <div className={styles.entityList}>
                            {experienceItems.map((exp, idx) => (
                              <div key={`exp-${idx}`} className={styles.entityItem}>
                                <strong>{exp.title}</strong>
                                {exp.subtitle && <span>{exp.subtitle}</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {projectItems.length > 0 && (
                        <div className={styles.expBlock}>
                          <h4>Projects</h4>
                          <div className={styles.entityList}>
                            {projectItems.map((proj, idx) => (
                              <div key={`proj-${idx}`} className={styles.entityItem}>
                                <strong>{proj.title}</strong>
                                {proj.subtitle && <span>{proj.subtitle}</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className={styles.emptyText}>
                      No structured experience or project entries were extracted. Use standard headings like "Experience" and "Projects" with clear bullet points.
                    </p>
                  )}
                </div>
              </section>

              {/* 4. Missing Keywords */}
              {analysisResult.missingKeywords?.length > 0 && (
                <section className={styles.keywordsCard}>
                  <div className={styles.cardHeaderRow}>
                    <div className={styles.cardTitleGroup}>
                      <KeyRound size={18} className={styles.cardIcon} />
                      <div>
                        <h3>Missing Keywords to Consider</h3>
                        <p className={styles.subCopy}>
                          Including relevant terms from this list (where accurate) can improve ATS match for {analysisResult.targetRole || 'your target role'}.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className={styles.chipsWrap}>
                    {analysisResult.missingKeywords.map((kw, idx) => (
                      <span key={idx} className={styles.kwChip}>
                        + {kw}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {/* 5. Strengths & Areas to Improve */}
              <section className={styles.strengthsGapsGrid}>
                <div className={`${styles.detailCard} ${styles['detailCard--good']}`}>
                  <h3>
                    <CheckCircle2 size={18} />
                    <span>What's Working Well</span>
                  </h3>
                  <ul>
                    {(analysisResult.strengths || []).map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className={`${styles.detailCard} ${styles['detailCard--warn']}`}>
                  <h3>
                    <AlertTriangle size={18} />
                    <span>Areas to Improve</span>
                  </h3>
                  <ul>
                    {(analysisResult.gaps || []).map((g, idx) => (
                      <li key={idx}>{g}</li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* 6. Personalized Recommendations */}
              <section className={styles.recommendationsSection}>
                <div className={styles.sectionHeading}>
                  <div className={styles.cardTitleGroup}>
                    <Sparkles size={18} className={styles.cardIcon} />
                    <h3>Personalized Recommendations</h3>
                  </div>
                  <p>Specific bullet rewrites you can copy directly into your resume.</p>
                </div>
                <SuggestionsList
                  suggestions={analysisResult.suggestions || []}
                  onCitationClick={handleCitationClick}
                />
              </section>
            </div>
          )}
        </>
      )}

      {/* TAB 2: HISTORY */}
      {activeTab === 'history' && (
        <ResumeHistory
          history={historyList}
          onSelect={handleSelectHistoryItem}
          onDelete={handleDeleteHistoryItem}
        />
      )}

      {/* Source Provenance Drawer */}
      <SourceDrawer
        citation={activeSource}
        onClose={() => setActiveSource(null)}
      />
    </div>
  );
}
