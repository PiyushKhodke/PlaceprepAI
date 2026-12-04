import React, { useState, useEffect } from 'react';
import { getFlaggedChunks, unflagChunk, deleteChunk } from '../../api/feedback.api';
import styles from './FlaggedChunks.module.scss';

const FlaggedChunks = () => {
  const [chunks, setChunks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const loadFlagged = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getFlaggedChunks();
      setChunks(data);
    } catch (err) {
      setError(err.message || 'Failed to load flagged chunks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFlagged();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleUnflag = async (chunkId) => {
    try {
      await unflagChunk(chunkId);
      showToast('Chunk unflagged and reset successfully.');
      setChunks((prev) => prev.filter((c) => c._id !== chunkId));
    } catch (err) {
      alert(`Error unflagging chunk: ${err.message}`);
    }
  };

  const handleDelete = async (chunkId) => {
    if (!window.confirm('Are you sure you want to permanently delete this chunk from the knowledge base?')) {
      return;
    }

    try {
      await deleteChunk(chunkId);
      showToast('Chunk permanently deleted.');
      setChunks((prev) => prev.filter((c) => c._id !== chunkId));
    } catch (err) {
      alert(`Error deleting chunk: ${err.message}`);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Flagged Chunks & Quality Moderation</h1>
          <p>
            Chunks cited in repeated downvoted student answers reach the flag threshold and are automatically excluded from RAG retrieval.
          </p>
        </div>
        <button className={styles.refreshBtn} onClick={loadFlagged} disabled={loading}>
          🔄 Refresh
        </button>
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
          fontSize: '0.88rem'
        }}>
          ✓ {toast}
        </div>
      )}

      {error && (
        <div style={{
          padding: '0.75rem 1rem',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid #ef4444',
          color: '#dc2626',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1.5rem',
        }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading flagged chunks...
        </div>
      ) : chunks.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.icon}>🛡️</div>
          <h3>All Chunks Healthy</h3>
          <p>No knowledge base chunks are currently flagged or under downvote review.</p>
        </div>
      ) : (
        <div className={styles.list}>
          {chunks.map((item) => {
            const isFlagged = item.flagged;
            return (
              <div
                key={item._id}
                className={`${styles.chunkCard} ${isFlagged ? styles['chunkCard--flagged'] : styles['chunkCard--review']}`}
              >
                <div className={styles.metaRow}>
                  <div className={styles.badges}>
                    <span className={`${styles.badge} ${isFlagged ? styles['badge--critical'] : styles['badge--warning']}`}>
                      {isFlagged ? '⛔ Flagged (Excluded)' : '⚠️ In Review'}
                    </span>
                    <span className={`${styles.badge} ${styles['badge--info']}`}>
                      Downvotes: {item.flagCount}
                    </span>
                    {item.metadata?.company && (
                      <span className={`${styles.badge} ${styles['badge--info']}`}>
                        🏢 {item.metadata.company}
                      </span>
                    )}
                    {item.metadata?.topic && (
                      <span className={`${styles.badge} ${styles['badge--info']}`}>
                        📖 {item.metadata.topic}
                      </span>
                    )}
                  </div>
                  <span className={styles.docTitle}>
                    Source: {item.document?.title || item.metadata?.title || 'Knowledge Base Document'}
                  </span>
                </div>

                <div className={styles.chunkText}>
                  {item.text}
                </div>

                <div className={styles.actionRow}>
                  <div className={styles.info}>
                    Chunk ID: <code>{item._id}</code>
                  </div>
                  <div className={styles.btnGroup}>
                    <button
                      className={styles.unflagBtn}
                      onClick={() => handleUnflag(item._id)}
                      title="Reset flag count to 0 and re-enable for retrieval"
                    >
                      ✓ Unflag & Re-enable
                    </button>
                    <button
                      className={styles.deleteBtn}
                      onClick={() => handleDelete(item._id)}
                      title="Permanently remove chunk from MongoDB"
                    >
                      🗑️ Delete Chunk
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FlaggedChunks;
