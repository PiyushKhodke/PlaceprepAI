import React, { useState, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  listKbDocuments,
  uploadKbDocument,
  deleteKbDocument,
  getDocChunks,
  reingestKbDocument,
} from '../../api/kb.api';
import FlaggedChunks from './FlaggedChunks';
import styles from './AdminKbManager.module.scss';

const SOURCE_TYPES = [
  { value: 'cs_fundamentals', label: 'CS Fundamentals' },
  { value: 'dsa', label: 'DSA & Algorithms' },
  { value: 'aptitude', label: 'Quantitative & Logical Aptitude' },
  { value: 'interview_experience', label: 'Company Interview Experiences' },
  { value: 'hr_questions', label: 'HR & Behavioral Questions' },
  { value: 'resume_guide', label: 'Resume ATS Guides' },
];

const AdminKbManager = () => {
  const [activeTab, setActiveTab] = useState('documents'); // 'documents' | 'upload' | 'flagged'

  // Document Library state
  const [documents, setDocuments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [search, setSearch] = useState('');
  const [sourceTypeFilter, setSourceTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Chunk preview state
  const [previewDoc, setPreviewDoc] = useState(null);
  const [chunks, setChunks] = useState([]);
  const [loadingChunks, setLoadingChunks] = useState(false);

  // Reingest state
  const [reingestingId, setReingestingId] = useState(null);

  // Upload Form state
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadMeta, setUploadMeta] = useState({
    title: '',
    sourceType: 'cs_fundamentals',
    company: '',
    role: '',
    topic: '',
    year: new Date().getFullYear(),
  });
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [ingestReport, setIngestReport] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchDocuments = async (page = 1) => {
    setLoadingDocs(true);
    try {
      const data = await listKbDocuments({
        page,
        limit: 10,
        sourceType: sourceTypeFilter || undefined,
        status: statusFilter || undefined,
      });
      setDocuments(data.documents || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, pages: 1 });
    } catch (err) {
      console.error('Failed to load documents:', err);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'documents') {
      fetchDocuments(pagination.page);
    }
  }, [activeTab, sourceTypeFilter, statusFilter]);

  // Dropzone setup
  const onDrop = (acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      const f = acceptedFiles[0];
      setSelectedFile(f);
      if (!uploadMeta.title) {
        setUploadMeta((prev) => ({
          ...prev,
          title: f.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
        }));
      }
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
      'text/markdown': ['.md'],
      'application/json': ['.json'],
    },
  });

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      alert('Please select a document file to upload.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setIngestReport(null);

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('title', uploadMeta.title);
    formData.append('sourceType', uploadMeta.sourceType);
    if (uploadMeta.company) formData.append('company', uploadMeta.company);
    if (uploadMeta.role) formData.append('role', uploadMeta.role);
    if (uploadMeta.topic) formData.append('topic', uploadMeta.topic);
    if (uploadMeta.year) formData.append('year', uploadMeta.year);

    try {
      const report = await uploadKbDocument(formData, (percent) => {
        setUploadProgress(percent);
      });
      setIngestReport(report);
      showToast('Document uploaded successfully! Embedding and indexing in background.');
      setSelectedFile(null);
      setUploadMeta({
        title: '',
        sourceType: 'cs_fundamentals',
        company: '',
        role: '',
        topic: '',
        year: new Date().getFullYear(),
      });
    } catch (err) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handlePreviewChunks = async (doc) => {
    setPreviewDoc(doc);
    setLoadingChunks(true);
    try {
      const res = await getDocChunks(doc._id);
      setChunks(res.chunks || []);
    } catch (err) {
      alert(`Failed to load chunks: ${err.message}`);
      setPreviewDoc(null);
    } finally {
      setLoadingChunks(false);
    }
  };

  const handleReingest = async (docId) => {
    setReingestingId(docId);
    try {
      const res = await reingestKbDocument(docId);
      showToast(`Re-ingestion complete: ${res.chunksCreated} chunks indexed.`);
      fetchDocuments(pagination.page);
    } catch (err) {
      alert(`Re-ingest failed: ${err.message}`);
    } finally {
      setReingestingId(null);
    }
  };

  const handleDelete = async (docId, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}" and all its vector chunks?`)) {
      return;
    }
    try {
      await deleteKbDocument(docId);
      showToast('Document and associated chunks deleted successfully.');
      fetchDocuments(pagination.page);
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  const filteredDocs = documents.filter((doc) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (doc.title || '').toLowerCase().includes(q) ||
      (doc.company || '').toLowerCase().includes(q) ||
      (doc.topic || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Knowledge Base & Vector Store Manager</h1>
        <p>Manage placement preparation reference documents, verify chunk embeddings, and monitor automated quality flags.</p>
      </div>

      {toast && (
        <div style={{
          padding: '0.75rem 1rem',
          background: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid #10b981',
          color: '#059669',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1.5rem',
          fontWeight: 600,
        }}>
          ✓ {toast}
        </div>
      )}

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tabBtn} ${activeTab === 'documents' ? styles['tabBtn--active'] : ''}`}
          onClick={() => setActiveTab('documents')}
        >
          📚 Document Library ({pagination.total || 0})
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'upload' ? styles['tabBtn--active'] : ''}`}
          onClick={() => setActiveTab('upload')}
        >
          📤 Ingest New Document
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'flagged' ? styles['tabBtn--active'] : ''}`}
          onClick={() => setActiveTab('flagged')}
        >
          🛡️ Flagged Chunks Quality
        </button>
      </div>

      {/* ── TAB 1: Document Library ── */}
      {activeTab === 'documents' && (
        <div>
          {/* Filter Bar */}
          <div className={styles.filterBar}>
            <input
              type="text"
              placeholder="Search by title, company, or topic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />

            <select
              value={sourceTypeFilter}
              onChange={(e) => setSourceTypeFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {SOURCE_TYPES.map((st) => (
                <option key={st.value} value={st.value}>{st.label}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="indexed">Indexed (Ready)</option>
              <option value="processing">Processing</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {/* Document Table */}
          <div className={styles.tableCard}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Title & Source</th>
                  <th>Category</th>
                  <th>Company / Topic</th>
                  <th>Chunks</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingDocs ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      Loading documents...
                    </td>
                  </tr>
                ) : filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No documents found matching filters.
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => (
                    <tr key={doc._id}>
                      <td>
                        <strong>{doc.title}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {doc.originalFileName || 'Direct Ingestion'}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                          {doc.sourceType?.replace('_', ' ')}
                        </span>
                      </td>
                      <td>
                        {doc.company ? <span>🏢 {doc.company} </span> : null}
                        {doc.topic ? <span>📖 {doc.topic}</span> : null}
                        {!doc.company && !doc.topic ? <span style={{ color: 'var(--text-muted)' }}>—</span> : null}
                      </td>
                      <td>
                        <strong>{doc.chunkCount || 0}</strong> chunks
                      </td>
                      <td>
                        <span className={`${styles.badge} ${styles[`badge--${doc.status}`]}`}>
                          {doc.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className={styles.actionBtns} style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className={styles.previewBtn}
                            onClick={() => handlePreviewChunks(doc)}
                            title="Preview vector chunks"
                          >
                            🔍 Preview
                          </button>
                          <button
                            type="button"
                            className={styles.reingestBtn}
                            onClick={() => handleReingest(doc._id)}
                            disabled={reingestingId === doc._id}
                            title="Re-split and re-embed document"
                          >
                            {reingestingId === doc._id ? 'Re-embedding…' : '🔄 Re-ingest'}
                          </button>
                          <button
                            type="button"
                            className={styles.deleteBtn}
                            onClick={() => handleDelete(doc._id, doc.title)}
                            title="Delete document and chunks"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className={styles.pagination}>
            <span>
              Showing page {pagination.page} of {pagination.pages} ({pagination.total} total documents)
            </span>
            <div className={styles.pageBtns}>
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => fetchDocuments(pagination.page - 1)}
              >
                ← Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchDocuments(pagination.page + 1)}
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: Upload Document ── */}
      {activeTab === 'upload' && (
        <div className={styles.uploadCard}>
          <form onSubmit={handleUploadSubmit}>
            {/* Dropzone */}
            <div
              {...getRootProps()}
              className={`${styles.dropzone} ${isDragActive ? styles['dropzone--active'] : ''}`}
            >
              <input {...getInputProps()} />
              <div className={styles.dropIcon}>📄</div>
              <h4>Drag & drop document here, or click to browse</h4>
              <p>Supports PDF, DOCX, Markdown (.md), Plain Text (.txt), and JSON</p>
              {selectedFile && (
                <div className={styles.fileSelected}>
                  Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </div>
              )}
            </div>

            {/* Metadata Fields */}
            <div className={styles.uploadGrid}>
              <div className={`${styles.formGroup} ${styles['formGroup--full']}`}>
                <label>Document Title</label>
                <input
                  type="text"
                  placeholder="e.g. Amazon SDE Interview Guide 2026"
                  value={uploadMeta.title}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, title: e.target.value })}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label>Category (Source Type)</label>
                <select
                  value={uploadMeta.sourceType}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, sourceType: e.target.value })}
                  required
                >
                  {SOURCE_TYPES.map((st) => (
                    <option key={st.value} value={st.value}>{st.label}</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label>Target Company (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Amazon, TCS, Google"
                  value={uploadMeta.company}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, company: e.target.value })}
                />
              </div>

              <div className={styles.formGroup}>
                <label>Target Role (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Software Engineer, SDE Intern"
                  value={uploadMeta.role}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, role: e.target.value })}
                />
              </div>

              <div className={styles.formGroup}>
                <label>Topic / Subject (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. DBMS, Dynamic Programming, System Design"
                  value={uploadMeta.topic}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, topic: e.target.value })}
                />
              </div>
            </div>

            {/* Progress Bar */}
            {isUploading && (
              <div>
                <div className={styles.progressBar}>
                  <div className={styles.progressFill} style={{ width: `${uploadProgress}%` }} />
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                  Uploading & processing: {uploadProgress}%
                </div>
              </div>
            )}

            <button type="submit" className={styles.submitBtn} disabled={isUploading || !selectedFile}>
              {isUploading ? 'Ingesting Document...' : 'Upload & Ingest Document'}
            </button>
          </form>

          {/* Ingestion Report */}
          {ingestReport && (
            <div style={{
              marginTop: '1.5rem',
              padding: '1.25rem',
              background: 'var(--surface-input)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)'
            }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--text)' }}>✓ Ingestion Report</h4>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Document ID: <code>{ingestReport.documentId}</code>
              </p>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Status: <strong>{ingestReport.status}</strong> — {ingestReport.message}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: Flagged Chunks ── */}
      {activeTab === 'flagged' && <FlaggedChunks />}

      {/* ── Per-Document Chunk Preview Modal ── */}
      {previewDoc && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <div>
                <h3>Chunks Preview: {previewDoc.title}</h3>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Total {chunks.length} chunks generated
                </span>
              </div>
              <button type="button" onClick={() => setPreviewDoc(null)}>×</button>
            </div>

            <div className={styles.modalBody}>
              {loadingChunks ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Loading chunks...
                </div>
              ) : chunks.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No chunks generated for this document.
                </div>
              ) : (
                chunks.map((c) => (
                  <div key={c._id} className={styles.chunkItem}>
                    <div className={styles.chunkMeta}>
                      <span>Chunk #{c.chunkIndex + 1}</span>
                      <span>
                        {c.flagged ? '⛔ Flagged' : c.flagCount > 0 ? `⚠️ ${c.flagCount} Downvotes` : '✓ Active in Index'}
                      </span>
                    </div>
                    <div className={styles.chunkBody}>{c.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminKbManager;
