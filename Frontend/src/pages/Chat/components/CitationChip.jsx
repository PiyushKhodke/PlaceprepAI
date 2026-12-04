import React from 'react';
import styles from './CitationChip.module.scss';

/**
 * CitationChip — Clickable pill chip representing a retrieved knowledge source.
 *
 * @param {{ citation: { n: number, title?: string, company?: string, year?: number }, onClick: () => void }} props
 */
export default function CitationChip({ citation, onClick }) {
  if (!citation) return null;

  return (
    <button
      type="button"
      className={styles.chip}
      onClick={onClick}
      title={`${citation.title || 'Verified Source'} ${citation.company ? `(${citation.company})` : ''}`}
    >
      <span className={styles.num}>[{citation.n}]</span>
      {citation.company && <span className={styles.company}>{citation.company}</span>}
    </button>
  );
}
