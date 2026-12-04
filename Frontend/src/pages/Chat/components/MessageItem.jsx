import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import CitationChip from './CitationChip';
import FeedbackButtons from '../../../components/Feedback/FeedbackButtons';
import styles from './MessageItem.module.scss';

/**
 * MessageItem — Individual chat turn bubble (user or assistant) with citations,
 * markdown parsing, copy button, and thumbs up/down feedback.
 *
 * @param {{
 *   message: { _id?: string, role: string, content: string, citations?: Array, timings?: object },
 *   isStreaming?: boolean,
 *   sessionId?: string,
 *   onCitationClick: (citation: object) => void
 * }} props
 */
export default function MessageItem({ message, isStreaming = false, sessionId, onCitationClick }) {
  const isUser = message.role === 'user';
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      // Copy fail fallback
    }
  };

  const citations = message.citations || [];

  return (
    <div className={`${styles.row} ${isUser ? styles.user : styles.assistant}`}>
      <div className={`${styles.avatar} ${isUser ? styles.userAvatar : styles.aiAvatar}`}>
        {isUser ? '👤' : '🤖'}
      </div>

      <div className={styles.contentWrapper}>
        <div className={styles.bubble}>
          {isUser ? (
            <p>{message.content}</p>
          ) : (
            <>
              <ReactMarkdown>{message.content}</ReactMarkdown>
              {isStreaming && <span className={styles.streamingCursor} />}

              {citations.length > 0 && (
                <div className={styles.citationsRow}>
                  <span className={styles.label}>Sources:</span>
                  {citations.map((c, idx) => (
                    <CitationChip
                      key={c.n || idx}
                      citation={c}
                      onClick={() => onCitationClick(c)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {!isUser && !isStreaming && (
          <div className={styles.footerBar}>
            <div className={styles.feedbackGroup}>
              <FeedbackButtons
                messageId={message._id || `msg_${Date.now()}`}
                sessionId={sessionId}
                chunkIds={(message.citations || []).map((c) => c.chunkId || c._id).filter(Boolean)}
                module="chat"
              />
              <button
                type="button"
                className={styles.iconBtn}
                onClick={handleCopy}
                title="Copy response"
                aria-label="Copy response"
              >
                {isCopied ? '✓' : '📋'}
              </button>
            </div>

            {message.timings?.totalMs && (
              <span className={styles.timings}>
                {message.timings.totalMs}ms
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
