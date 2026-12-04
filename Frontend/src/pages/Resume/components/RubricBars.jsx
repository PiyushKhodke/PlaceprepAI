import React from 'react';
import { Layout, KeyRound, Zap, Columns3, Target } from 'lucide-react';
import styles from './RubricBars.module.scss';

const DIMENSIONS = [
  { key: 'formatting', label: 'Formatting & Layout', desc: 'Single-column, clean ATS font, readability', Icon: Layout },
  { key: 'keywords', label: 'Keywords & Technical Fit', desc: 'Alignment with standard tech placement stack', Icon: KeyRound },
  { key: 'impact', label: 'Impact & Quantification', desc: 'Action verbs and measurable results', Icon: Zap },
  { key: 'structure', label: 'Structure & Sections', desc: 'Clear Contact, Education, Skills, Projects', Icon: Columns3 },
  { key: 'roleFit', label: 'Target Role Match', desc: 'Domain alignment with target role expectations', Icon: Target },
];

/**
 * RubricBars — Visual breakdown of the 5 ATS scoring dimensions.
 */
export default function RubricBars({ breakdown = {} }) {
  return (
    <div className={styles.container}>
      {DIMENSIONS.map(({ key, label, desc, Icon }) => {
        const score = breakdown[key] ?? 70;
        let barClass = styles.low;
        if (score >= 80) barClass = styles.high;
        else if (score >= 60) barClass = styles.medium;

        return (
          <div key={key} className={styles.item} title={desc}>
            <div className={styles.header}>
              <span className={styles.label}>
                <Icon size={15} className={styles.dimIcon} />
                {label}
              </span>
              <span className={styles.value}>{score}%</span>
            </div>
            <div className={styles.track}>
              <div
                className={`${styles.bar} ${barClass}`}
                style={{ width: `${score}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
