import React, { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import styles from './ResumeHistory.module.scss';
import ScoreGauge from './ScoreGauge';
import RubricBars from './RubricBars';

/**
 * ResumeHistory — Renders past analyses, score trajectory chart, and side-by-side comparison.
 *
 * @param {{
 *   history: Array<object>,
 *   onSelect: (id: string) => void,
 *   onDelete: (id: string) => void
 * }} props
 */
export default function ResumeHistory({ history = [], onSelect, onDelete }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [showCompare, setShowCompare] = useState(false);

  // Prepare chronological chart data (oldest to newest)
  const chartData = [...history]
    .reverse()
    .map((item, idx) => ({
      index: `#${idx + 1}`,
      score: item.atsScore,
      date: new Date(item.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }),
      fileName: item.originalFileName || 'Resume',
    }));

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((i) => i !== id);
      }
      if (prev.length >= 2) {
        // Replace first
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const itemA = history.find((h) => h._id === selectedIds[0]);
  const itemB = history.find((h) => h._id === selectedIds[1]);

  return (
    <div className={styles.container}>
      {history.length >= 2 && (
        <div className={styles.chartCard}>
          <h3>📈 ATS Score Trajectory Over Time</h3>
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    borderRadius: '8px',
                    color: 'var(--text)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="var(--primary)"
                  strokeWidth={3}
                  dot={{ r: 5, fill: 'var(--primary)' }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className={styles.listHeader}>
        <h3>Past Analyses ({history.length})</h3>
        <button
          type="button"
          className={styles.compareBtn}
          disabled={selectedIds.length !== 2}
          onClick={() => setShowCompare(true)}
        >
          Compare 2 Selected ({selectedIds.length}/2)
        </button>
      </div>

      <div className={styles.table}>
        {history.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', padding: '2rem', textAlign: 'center' }}>
            No resume evaluations yet. Upload your resume above to get started!
          </div>
        ) : (
          history.map((record) => {
            const isSelected = selectedIds.includes(record._id);
            let pillClass = styles.low;
            if (record.atsScore >= 80) pillClass = styles.high;
            else if (record.atsScore >= 60) pillClass = styles.medium;

            const dateStr = new Date(record.createdAt).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div key={record._id} className={styles.row}>
                <div className={styles.leftCol}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={isSelected}
                    onChange={() => handleToggleSelect(record._id)}
                    title="Select to compare"
                  />
                  <div className={styles.info}>
                    <span className={styles.fileName}>{record.originalFileName || 'Resume Document'}</span>
                    <span className={styles.meta}>
                      {record.targetRole || 'Software Engineer'} {record.targetCompany ? `• ${record.targetCompany}` : ''} • {dateStr}
                    </span>
                  </div>
                </div>

                <div className={styles.rightCol}>
                  <div className={`${styles.scorePill} ${pillClass}`}>
                    {record.atsScore} / 100
                  </div>
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => onSelect(record._id)}
                  >
                    View Report
                  </button>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={() => onDelete(record._id)}
                    title="Delete record"
                  >
                    🗑
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Compare Two Analyses Modal */}
      {showCompare && itemA && itemB && (
        <div className={styles.modalBackdrop} onClick={(e) => e.target === e.currentTarget && setShowCompare(false)}>
          <div className={styles.compareModal}>
            <div className={styles.compareHeader}>
              <h3>⚖️ Side-by-Side Analysis Comparison</h3>
              <button
                type="button"
                className={styles.deleteBtn}
                style={{ fontSize: '1.2rem' }}
                onClick={() => setShowCompare(false)}
              >
                ✕
              </button>
            </div>

            <div style={{ textAlign: 'center', padding: '0.5rem', background: 'var(--surface-2)', borderRadius: '8px' }}>
              <strong>Score Change: </strong>
              <span style={{
                color: itemB.atsScore >= itemA.atsScore ? 'var(--success)' : 'var(--error)',
                fontWeight: 700,
                fontSize: '1.1rem'
              }}>
                {itemB.atsScore >= itemA.atsScore ? `+${itemB.atsScore - itemA.atsScore}` : `${itemB.atsScore - itemA.atsScore}`} points
              </span>
            </div>

            <div className={styles.compareGrid}>
              <div className={styles.compareCard}>
                <h4>{itemA.originalFileName}</h4>
                <small style={{ color: 'var(--text-muted)' }}>{new Date(itemA.createdAt).toLocaleDateString()}</small>
                <ScoreGauge score={itemA.atsScore} />
                <RubricBars breakdown={itemA.scoringBreakdown || {}} />
              </div>

              <div className={styles.compareCard}>
                <h4>{itemB.originalFileName}</h4>
                <small style={{ color: 'var(--text-muted)' }}>{new Date(itemB.createdAt).toLocaleDateString()}</small>
                <ScoreGauge score={itemB.atsScore} />
                <RubricBars breakdown={itemB.scoringBreakdown || {}} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
