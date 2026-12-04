import React from 'react';
import styles from './SessionList.module.scss';

/**
 * SessionList — Sidebar containing past chat conversations and the New Chat action.
 *
 * @param {{
 *   sessions: Array<{ _id: string, title: string, messageCount: number, updatedAt: string }>,
 *   activeId: string | null,
 *   onSelect: (id: string) => void,
 *   onNewChat: () => void,
 *   onDelete: (id: string) => void,
 *   mobileOpen: boolean,
 *   onCloseMobile: () => void
 * }} props
 */
export default function SessionList({
  sessions = [],
  activeId,
  onSelect,
  onNewChat,
  onDelete,
  mobileOpen = false,
  onCloseMobile,
}) {
  return (
    <>
      {mobileOpen && <div className={styles.mobileBackdrop} onClick={onCloseMobile} />}

      <aside className={`${styles.sidebar} ${mobileOpen ? styles.openMobile : ''}`}>
        <div className={styles.topBar}>
          <button
            type="button"
            className={styles.newChatBtn}
            onClick={() => {
              onNewChat();
              if (mobileOpen && onCloseMobile) onCloseMobile();
            }}
          >
            <span>+</span>
            <span>New Chat</span>
          </button>
        </div>

        <div className={styles.list}>
          {sessions.length === 0 ? (
            <div className={styles.emptyState}>No previous chats yet.</div>
          ) : (
            sessions.map((s) => {
              const isActive = s._id === activeId;
              const dateStr = s.updatedAt
                ? new Date(s.updatedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })
                : '';

              return (
                <div
                  key={s._id}
                  className={`${styles.sessionItem} ${isActive ? styles.active : ''}`}
                  onClick={() => {
                    onSelect(s._id);
                    if (mobileOpen && onCloseMobile) onCloseMobile();
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div className={styles.itemInfo}>
                    <span className={styles.itemTitle}>{s.title || 'Untitled Chat'}</span>
                    <span className={styles.itemMeta}>
                      {s.messageCount} msg{s.messageCount !== 1 ? 's' : ''} {dateStr ? `· ${dateStr}` : ''}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(s._id);
                    }}
                    title="Delete session"
                    aria-label="Delete chat session"
                  >
                    🗑
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
