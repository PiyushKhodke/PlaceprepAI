import React, { useState } from 'react';
import styles from './SuggestionsList.module.scss';

/**
 * SuggestionsList — Actionable rewrite suggestions with BEFORE -> AFTER comparisons.
 *
 * @param {{
 *   suggestions: Array<{ section: string, issue: string, rewriteExample: string, sourceN?: number }>,
 *   onCitationClick?: (sourceN: number) => void
 * }} props
 */
export default function SuggestionsList({ suggestions = [], onCitationClick }) {
  const [copiedIdx, setCopiedIdx] = useState(null);

  if (!suggestions || suggestions.length === 0) {
    return <p style={{ color: 'var(--text-muted)' }}>No critical revision suggestions found. Your structure is solid!</p>;
  }

  const handleCopy = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className={styles.container}>
      {suggestions.map((sug, idx) => {
        // Split BEFORE and AFTER if present
        let beforeText = '';
        let afterText = sug.rewriteExample;

        if (sug.rewriteExample.includes('BEFORE:') && sug.rewriteExample.includes('AFTER:')) {
          const parts = sug.rewriteExample.split(/AFTER:/i);
          beforeText = parts[0].replace(/BEFORE:/i, '').trim();
          afterText = parts[1] ? parts[1].trim() : '';
        }

        return (
          <div key={idx} className={styles.card}>
            <div className={styles.cardHeader}>
              <span className={styles.sectionBadge}>{sug.section || 'General'}</span>
              {sug.sourceN && onCitationClick && (
                <button
                  type="button"
                  className={styles.citationLink}
                  onClick={() => onCitationClick(sug.sourceN)}
                  title="View authoritative guideline"
                >
                  Source [{sug.sourceN}] ↗
                </button>
              )}
            </div>

            <div className={styles.issueText}>{sug.issue}</div>

            <div className={styles.rewriteBox}>
              {beforeText && (
                <div className={styles.beforeLine}>
                  <strong>BEFORE:</strong> {beforeText}
                </div>
              )}
              <div className={styles.afterLine}>
                <strong>RECOMMENDED AFTER:</strong> {afterText || sug.rewriteExample}
              </div>
            </div>

            <div className={styles.footer}>
              <button
                type="button"
                className={styles.copyBtn}
                onClick={() => handleCopy(afterText || sug.rewriteExample, idx)}
              >
                {copiedIdx === idx ? '✓ Copied to clipboard' : 'Copy improved bullet'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
