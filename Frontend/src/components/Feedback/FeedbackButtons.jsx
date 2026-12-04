import React, { useState } from 'react';
import styles from './FeedbackButtons.module.scss';
import { submitFeedback } from '../../api/feedback.api';

/**
 * FeedbackButtons — Universal thumbs up/down with optimistic state,
 * optional comment modal, and auto-dismissing toast.
 */
const FeedbackButtons = ({
  messageId,
  sessionId = null,
  chunkIds = [],
  module = 'chat',
  onFeedbackRecorded,
}) => {
  const [rating, setRating] = useState(null); // 'up' | 'down' | null
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [pendingRating, setPendingRating] = useState(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const handleRate = async (newRating) => {
    // If already active, toggle off or allow change
    if (rating === newRating) return;

    if (newRating === 'down') {
      // Open comment modal for downvote to optionally collect feedback
      setPendingRating('down');
      setShowCommentModal(true);
      return;
    }

    // Upvote: optimistic update
    setRating('up');
    showToast('👍 Thanks for your positive feedback!');

    try {
      await submitFeedback({
        messageId,
        sessionId,
        rating: 'up',
        chunkIds,
        module,
      });
      if (onFeedbackRecorded) onFeedbackRecorded('up');
    } catch (err) {
      console.error('Failed to submit feedback:', err);
    }
  };

  const handleModalSubmit = async () => {
    setSubmitting(true);
    setRating(pendingRating);
    setShowCommentModal(false);
    showToast('Feedback noted. We will refine this answer.');

    try {
      await submitFeedback({
        messageId,
        sessionId,
        rating: pendingRating,
        comment: comment.trim(),
        chunkIds,
        module,
      });
      if (onFeedbackRecorded) onFeedbackRecorded(pendingRating);
    } catch (err) {
      console.error('Failed to submit feedback:', err);
    } finally {
      setSubmitting(false);
      setComment('');
      setPendingRating(null);
    }
  };

  const handleModalCancel = async () => {
    // Still record downvote even if user skips optional comment
    setRating(pendingRating);
    setShowCommentModal(false);
    showToast('Feedback recorded.');

    try {
      await submitFeedback({
        messageId,
        sessionId,
        rating: pendingRating,
        chunkIds,
        module,
      });
      if (onFeedbackRecorded) onFeedbackRecorded(pendingRating);
    } catch (err) {
      console.error('Failed to submit feedback:', err);
    } finally {
      setPendingRating(null);
      setComment('');
    }
  };

  return (
    <div className={styles.container}>
      {toast && <div className={styles.toast}>{toast}</div>}

      <button
        type="button"
        className={`${styles.feedbackBtn} ${rating === 'up' ? styles['feedbackBtn--activeUp'] : ''}`}
        onClick={() => handleRate('up')}
        aria-label="Helpful answer"
        title="Helpful answer"
        disabled={submitting}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
        </svg>
      </button>

      <button
        type="button"
        className={`${styles.feedbackBtn} ${rating === 'down' ? styles['feedbackBtn--activeDown'] : ''}`}
        onClick={() => handleRate('down')}
        aria-label="Needs improvement"
        title="Needs improvement"
        disabled={submitting}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3" />
        </svg>
      </button>

      {/* Optional Comment Modal */}
      {showCommentModal && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modal}>
            <h4>Help us improve</h4>
            <p>What could be better about this answer? (Inaccurate fact, outdated question, unclear explanation, etc.)</p>
            <textarea
              placeholder="Add optional notes or corrections..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={500}
            />
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={handleModalCancel}
              >
                Skip Comment
              </button>
              <button
                type="button"
                className={styles.submitBtn}
                onClick={handleModalSubmit}
              >
                Submit Feedback
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeedbackButtons;
