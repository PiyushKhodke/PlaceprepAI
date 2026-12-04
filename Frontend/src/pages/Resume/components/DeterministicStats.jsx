import React from 'react';
import styles from './DeterministicStats.module.scss';

/**
 * DeterministicStats — Displays deterministic metrics computed on resume text.
 *
 * @param {{ metrics: {
 *   wordCount?: number,
 *   bulletCount?: number,
 *   quantifiedBulletRatio?: number,
 *   sectionCount?: number,
 *   actionVerbCount?: number,
 *   deterministicScore?: number
 * } }} props
 */
export default function DeterministicStats({ metrics = {} }) {
  const {
    wordCount = 0,
    bulletCount = 0,
    quantifiedBulletRatio = 0,
    sectionCount = 0,
    actionVerbCount = 0,
    deterministicScore = 0,
  } = metrics;

  const items = [
    {
      val: wordCount,
      label: 'Word Count',
      sub: wordCount >= 350 && wordCount <= 750 ? '✓ Ideal (1 page)' : 'Target 350–750',
    },
    {
      val: bulletCount,
      label: 'Bullet Points',
      sub: bulletCount >= 8 ? '✓ Strong structure' : 'Recommended ≥ 8',
    },
    {
      val: `${quantifiedBulletRatio}%`,
      label: 'Quantified Impact',
      sub: quantifiedBulletRatio >= 35 ? '✓ High metric density' : 'Add %, numbers, $',
    },
    {
      val: actionVerbCount,
      label: 'Action Verbs',
      sub: actionVerbCount >= 6 ? '✓ Active tone' : 'Use built, led, etc.',
    },
    {
      val: `${sectionCount}/5`,
      label: 'Core Sections',
      sub: sectionCount === 5 ? '✓ All present' : 'Include Experience',
    },
    {
      val: `${deterministicScore}/100`,
      label: 'Format & Syntax',
      sub: deterministicScore >= 70 ? '✓ ATS structure valid' : 'Refine layout & keywords',
    },
  ];

  return (
    <div className={styles.grid}>
      {items.map((it, idx) => (
        <div key={idx} className={styles.statCard}>
          <span className={styles.statVal}>{it.val}</span>
          <span className={styles.statLabel}>{it.label}</span>
          <span className={styles.statSub}>{it.sub}</span>
        </div>
      ))}
    </div>
  );
}
