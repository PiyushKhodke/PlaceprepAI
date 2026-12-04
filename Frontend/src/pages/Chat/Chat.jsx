import React, { useState, useEffect, useRef } from 'react';
import SessionList from './components/SessionList';
import MessageItem from './components/MessageItem';
import ChatInput from './components/ChatInput';
import PromptSuggestions from './components/PromptSuggestions';
import SourceDrawer from './components/SourceDrawer';
import QuizModal from './components/QuizModal';
import styles from './Chat.module.scss';
import {
  getSessions,
  createSession,
  getSession,
  deleteSession,
  streamChatMessage,
  generateQuiz,
} from '../../api/chat.api';

export default function Chat() {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeCitation, setActiveCitation] = useState(null);
  const [quizData, setQuizData] = useState(null);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const abortControllerRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Auto-scroll to bottom of messages
  const scrollToBottom = (behavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  // Load user sessions on mount
  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      const data = await getSessions();
      setSessions(data);
      if (data.length > 0 && !activeSessionId) {
        // Select most recent session
        selectSession(data[0]._id);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load chat history.');
    }
  };

  const selectSession = async (id) => {
    if (isGenerating) return;
    setActiveSessionId(id);
    setErrorMessage(null);
    try {
      const session = await getSession(id);
      setMessages(session.messages || []);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load session messages.');
    }
  };

  const handleNewChat = async () => {
    if (isGenerating) return;
    try {
      const newSession = await createSession({ title: 'New Chat', module: 'chat' });
      setSessions((prev) => [
        {
          _id: newSession._id,
          title: newSession.title,
          module: newSession.module,
          messageCount: 0,
          updatedAt: newSession.updatedAt,
        },
        ...prev,
      ]);
      setActiveSessionId(newSession._id);
      setMessages([]);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to create new chat.');
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await deleteSession(id);
      const remaining = sessions.filter((s) => s._id !== id);
      setSessions(remaining);
      if (activeSessionId === id) {
        if (remaining.length > 0) {
          selectSession(remaining[0]._id);
        } else {
          setActiveSessionId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete session.');
    }
  };

  const handleSend = async (customText) => {
    const query = (customText || inputText).trim();
    if (!query || isGenerating) return;

    setInputText('');
    setErrorMessage(null);

    let currentSessionId = activeSessionId;

    // Create session if none active
    if (!currentSessionId) {
      try {
        const created = await createSession({
          title: query.slice(0, 40),
          module: 'chat',
        });
        currentSessionId = created._id;
        setActiveSessionId(created._id);
        setSessions((prev) => [
          {
            _id: created._id,
            title: created.title,
            module: created.module,
            messageCount: 0,
            updatedAt: created.updatedAt,
          },
          ...prev,
        ]);
      } catch (err) {
        setErrorMessage(err.message || 'Failed to initialize session.');
        return;
      }
    }

    // Append user message locally
    const userMsg = { role: 'user', content: query, createdAt: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);

    // Prepare assistant streaming placeholder
    const streamingAssistantMsg = {
      role: 'assistant',
      content: '',
      citations: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, streamingAssistantMsg]);

    setIsGenerating(true);
    abortControllerRef.current = new AbortController();

    let accumulatedContent = '';

    await streamChatMessage(currentSessionId, query, {
      signal: abortControllerRef.current.signal,
      onToken: (token) => {
        accumulatedContent += token;
        setMessages((prev) => {
          const next = [...prev];
          const lastIdx = next.length - 1;
          if (lastIdx >= 0 && next[lastIdx].role === 'assistant') {
            next[lastIdx] = {
              ...next[lastIdx],
              content: accumulatedContent,
            };
          }
          return next;
        });
      },
      onDone: (metadata) => {
        setMessages((prev) => {
          const next = [...prev];
          const lastIdx = next.length - 1;
          if (lastIdx >= 0 && next[lastIdx].role === 'assistant') {
            next[lastIdx] = {
              ...next[lastIdx],
              _id: metadata.messageId,
              content: accumulatedContent,
              citations: metadata.citations || [],
              timings: metadata.timings,
            };
          }
          return next;
        });
        setIsGenerating(false);

        // Update session summary in sidebar
        setSessions((prev) =>
          prev.map((s) =>
            s._id === currentSessionId
              ? {
                  ...s,
                  title: s.title === 'New Chat' ? query.slice(0, 35) + '…' : s.title,
                  messageCount: (s.messageCount || 0) + 2,
                  updatedAt: new Date().toISOString(),
                }
              : s
          )
        );
      },
      onError: (err) => {
        setIsGenerating(false);
        setErrorMessage(err.message || 'Error while generating answer.');
      },
    });
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsGenerating(false);
    }
  };

  const handleTriggerQuiz = async () => {
    if (!activeSessionId || isGeneratingQuiz) return;
    setIsGeneratingQuiz(true);
    setErrorMessage(null);

    try {
      const quiz = await generateQuiz(activeSessionId);
      setQuizData(quiz);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to generate practice quiz.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const currentSession = sessions.find((s) => s._id === activeSessionId);

  return (
    <div className={styles.pageLayout}>
      <SessionList
        sessions={sessions}
        activeId={activeSessionId}
        onSelect={selectSession}
        onNewChat={handleNewChat}
        onDelete={handleDeleteSession}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className={styles.chatMain}>
        <header className={styles.chatHeader}>
          <div className={styles.headerLeft}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open chat sessions list"
            >
              ☰
            </button>
            <h1 className={styles.sessionTitle}>{currentSession?.title || 'Placement Assistant'}</h1>
            <span className={styles.moduleBadge}>Verified Placement RAG</span>
          </div>

          <div className={styles.headerRight}>
            <button
              type="button"
              className={styles.quizTriggerBtn}
              onClick={handleTriggerQuiz}
              disabled={isGeneratingQuiz || messages.length === 0}
              title="Generate a targeted MCQ quiz from the current conversation"
            >
              <span>{isGeneratingQuiz ? '⏳' : '🎯'}</span>
              <span>{isGeneratingQuiz ? 'Generating…' : 'Generate Quiz'}</span>
            </button>
          </div>
        </header>

        <div className={styles.messageArea}>
          {errorMessage && (
            <div className={styles.errorBanner}>
              <span>{errorMessage}</span>
              <button onClick={() => setErrorMessage(null)}>✕</button>
            </div>
          )}

          {messages.length === 0 ? (
            <PromptSuggestions onSelectPrompt={(text) => handleSend(text)} />
          ) : (
            <div className={styles.messagesList}>
              {messages.map((msg, idx) => {
                const isLastMsg = idx === messages.length - 1;
                return (
                  <MessageItem
                    key={msg._id || idx}
                    message={msg}
                    sessionId={activeSessionId}
                    isStreaming={isLastMsg && isGenerating && msg.role === 'assistant'}
                    onCitationClick={(citation) => setActiveCitation(citation)}
                  />
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <ChatInput
          value={inputText}
          onChange={setInputText}
          onSend={() => handleSend()}
          onStop={handleStop}
          isGenerating={isGenerating}
        />
      </main>

      {/* Slide-in Source Drawer */}
      <SourceDrawer
        citation={activeCitation}
        onClose={() => setActiveCitation(null)}
      />

      {/* Practice Quiz Modal */}
      {quizData && (
        <QuizModal
          quiz={quizData}
          onClose={() => setQuizData(null)}
          onComplete={() => {
            // Optional callback
          }}
        />
      )}
    </div>
  );
}
