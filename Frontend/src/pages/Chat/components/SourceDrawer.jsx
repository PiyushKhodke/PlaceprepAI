import React, { useState } from 'react';
import styles from './SourceDrawer.module.scss';

/**
 * SourceDrawer — Displays detailed provenance and verified chunk snippet for citations.
 *
 * @param {{ citation: object | null, onClose: () => void }} props
 */
export default function SourceDrawer({ citation, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!citation) return null;

  const handleCopy = async () => {
    if (!citation.snippet) return;
    try {
      await navigator.clipboard.writeText(citation.snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Knowledge Source Details">
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            <span className={styles.badge}>Source [{citation.n}]</span>
            <h3>{citation.company || citation.title || 'Verified Context'}</h3>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close drawer">
            ✕
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.verifiedBanner}>
            <span>✓</span>
            <span>Retrieved from Curated Placement Knowledge Base</span>
          </div>

          <div className={styles.metaGrid}>
            <div className={styles.metaItem}>
              <span>Company</span>
              <span>{citation.company || 'General / Multi-company'}</span>
            </div>
            <div className={styles.metaItem}>
              <span>Year</span>
              <span>{citation.year || 'Recent (2023–2024)'}</span>
            </div>
            <div className={styles.metaItem}>
              <span>Role / Domain</span>
              <span>{citation.role || 'Software Engineer / Campus'}</span>
            </div>
            <div className={styles.metaItem}>
              <span>Document</span>
              <span>{citation.title || 'Placement Guide'}</span>
            </div>
          </div>

          <div className={styles.snippetSection}>
            <label>Retrieved Knowledge Chunk</label>
            <div className={styles.snippetBox}>
              {citation.snippet || 'No text snippet available.'}
            </div>
          </div>
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.copyBtn} onClick={handleCopy}>
            {copied ? '✓ Snippet Copied!' : 'Copy Source Text'}
          </button>
        </footer>
      </aside>
    </>
  );
}
