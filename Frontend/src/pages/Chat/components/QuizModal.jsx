import React, { useState } from 'react';
import styles from './QuizModal.module.scss';
import { submitQuiz } from '../../../api/chat.api';

/**
 * QuizModal — Interactive MCQ placement assessment generated from retrieved context.
 *
 * @param {{ quiz: { topic: string, questions: Array }, onClose: () => void, onComplete: (res: object) => void }} props
 */
export default function QuizModal({ quiz, onClose, onComplete }) {
  const [selectedAnswers, setSelectedAnswers] = useState(
    () => (quiz?.questions || []).map(() => null)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  if (!quiz || !quiz.questions?.length) return null;

  const handleSelect = (qIdx, optIdx) => {
    if (result) return; // Locked once evaluated
    setSelectedAnswers((prev) => {
      const next = [...prev];
      next[qIdx] = optIdx;
      return next;
    });
  };

  const allAnswered = selectedAnswers.every((ans) => ans !== null);

  const handleSubmit = async () => {
    if (!allAnswered || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const payload = {
        topic: quiz.topic || 'Placement Topic',
        questions: quiz.questions.map((q, idx) => ({
          questionText: q.questionText,
          options: q.options,
          correctIndex: q.correctIndex,
          selectedIndex: selectedAnswers[idx],
          explanation: q.explanation || '',
        })),
      };

      const res = await submitQuiz(payload);
      setResult(res);
      if (onComplete) onComplete(res);
    } catch (err) {
      setError(err.message || 'Failed to submit quiz.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const letters = ['A', 'B', 'C', 'D'];

  return (
    <div className={styles.backdrop} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-label="Placement MCQ Quiz">
        <header className={styles.header}>
          <div className={styles.titleArea}>
            <h3>🎯 Placement Practice Quiz</h3>
            <p>Topic: {quiz.topic || 'Placement Preparation'}</p>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close quiz">
            ✕
          </button>
        </header>

        <div className={styles.body}>
          {result && (
            <div className={styles.resultBanner}>
              <div>
                <h4>
                  {result.percentScore >= 80
                    ? '🎉 Mastered!'
                    : result.percentScore >= 60
                    ? '👍 Good Effort!'
                    : '💡 Needs Revision'}
                </h4>
                <p>
                  {result.percentScore >= 80
                    ? 'Topic mastered and removed from weak topics.'
                    : result.percentScore >= 60
                    ? 'You passed, but keep revising the core patterns.'
                    : 'Saved to your Weak Topics dashboard for targeted revision.'}
                </p>
              </div>
              <div className={styles.scoreCircle}>
                {result.score} / {result.total} ({result.percentScore}%)
              </div>
            </div>
          )}

          {error && <div className={styles.explanationBox} style={{ borderColor: 'var(--error)' }}>{error}</div>}

          {quiz.questions.map((q, qIdx) => {
            const isEvaluated = Boolean(result);
            const userChoice = selectedAnswers[qIdx];
            const correctChoice = q.correctIndex;

            return (
              <div key={qIdx} className={styles.questionCard}>
                <div className={styles.qHeader}>
                  <span className={styles.qNum}>Q{qIdx + 1}</span>
                  <span className={styles.qText}>{q.questionText}</span>
                </div>

                <div className={styles.optionsList}>
                  {q.options.map((opt, optIdx) => {
                    let optClass = styles.optionBtn;
                    if (isEvaluated) {
                      if (optIdx === correctChoice) {
                        optClass += ` ${styles.correct}`;
                      } else if (userChoice === optIdx && userChoice !== correctChoice) {
                        optClass += ` ${styles.wrong}`;
                      }
                    } else if (userChoice === optIdx) {
                      optClass += ` ${styles.selected}`;
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        className={optClass}
                        onClick={() => handleSelect(qIdx, optIdx)}
                        disabled={isEvaluated}
                      >
                        <span className={styles.letter}>{letters[optIdx]}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {isEvaluated && q.explanation && (
                  <div className={styles.explanationBox}>
                    <strong>Explanation:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <footer className={styles.footer}>
          {!result ? (
            <button
              type="button"
              className={styles.submitBtn}
              onClick={handleSubmit}
              disabled={!allAnswered || isSubmitting}
            >
              {isSubmitting ? 'Evaluating…' : `Submit Quiz (${selectedAnswers.filter(Boolean).length}/${quiz.questions.length})`}
            </button>
          ) : (
            <button type="button" className={styles.submitBtn} onClick={onClose}>
              Done
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
