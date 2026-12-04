import React, { useRef, useEffect } from 'react';
import styles from './ChatInput.module.scss';

/**
 * ChatInput — Auto-growing input box with Enter to send, Shift+Enter for newline,
 * and stop button during streaming.
 *
 * @param {{
 *   value: string,
 *   onChange: (val: string) => void,
 *   onSend: () => void,
 *   onStop?: () => void,
 *   isGenerating: boolean,
 *   disabled?: boolean,
 *   placeholder?: string,
 * }} props
 */
export default function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  isGenerating,
  disabled = false,
  placeholder = 'Ask a placement question (e.g., TCS interview rounds, dynamic programming, or aptitude tips)…',
}) {
  const textareaRef = useRef(null);

  // Auto-resize textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
    }
  }, [value]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && value.trim() && !disabled) {
        onSend();
      }
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.inputWrapper}>
        <textarea
          ref={textareaRef}
          className={styles.textarea}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
        />

        <div className={styles.actions}>
          {isGenerating ? (
            <button
              type="button"
              className={styles.stopBtn}
              onClick={onStop}
              title="Stop generating"
              aria-label="Stop generation"
            >
              ⏹
            </button>
          ) : (
            <button
              type="button"
              className={styles.sendBtn}
              onClick={onSend}
              disabled={disabled || !value.trim()}
              title="Send message (Enter)"
              aria-label="Send message"
            >
              ↑
            </button>
          )}
        </div>
      </div>

      <div className={styles.hint}>
        <span>Use Shift + Enter for a new line</span>
        <span>Answers grounded in verified knowledge base</span>
      </div>
    </div>
  );
}
