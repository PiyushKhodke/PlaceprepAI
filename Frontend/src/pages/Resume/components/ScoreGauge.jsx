import React, { useEffect, useState } from 'react';
import styles from './ScoreGauge.module.scss';

/**
 * ScoreGauge — Animated circular SVG ATS score meter.
 *
 * @param {{ score: number }} props
 */
export default function ScoreGauge({ score = 0 }) {
  const [animatedScore, setAnimatedScore] = useState(0);

  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (animatedScore / 100) * circumference;

  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedScore(Math.min(100, Math.max(0, score)));
    }, 150);
    return () => clearTimeout(timer);
  }, [score]);

  // Color mapping based on score
  let strokeColor = 'var(--error)';
  let gradeText = 'Needs Work';
  let gradeClass = styles.low;

  if (score >= 80) {
    strokeColor = 'var(--success)';
    gradeText = 'Interview Ready';
    gradeClass = styles.high;
  } else if (score >= 60) {
    strokeColor = 'var(--warning)';
    gradeText = 'Competitive';
    gradeClass = styles.medium;
  }

  return (
    <div className={styles.gaugeContainer}>
      <svg className={styles.svg} width="190" height="190" viewBox="0 0 190 190">
        <circle
          className={styles.bgCircle}
          cx="95"
          cy="95"
          r={radius}
        />
        <circle
          className={styles.meterCircle}
          cx="95"
          cy="95"
          r={radius}
          stroke={strokeColor}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>

      <div className={styles.innerContent}>
        <span className={styles.scoreVal}>{animatedScore}</span>
        <span className={styles.scoreMax}>ATS Score</span>
      </div>

      <div className={`${styles.gradeBadge} ${gradeClass}`}>
        {gradeText}
      </div>
    </div>
  );
}
