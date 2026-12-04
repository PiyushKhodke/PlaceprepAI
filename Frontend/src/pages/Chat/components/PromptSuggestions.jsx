import React from 'react';
import styles from './PromptSuggestions.module.scss';

const SUGGESTIONS = [
  {
    category: '🏢 Company Prep',
    text: 'What are the technical interview rounds and coding patterns asked at Amazon?',
  },
  {
    category: '🧠 Quantitative Aptitude',
    text: 'Explain shortcut formulas and methods for Time, Speed, Distance, and Work problems.',
  },
  {
    category: '💻 CS Fundamentals',
    text: 'What is the difference between Process and Thread, and how does OS scheduling work?',
  },
  {
    category: '👔 HR & Behavioral',
    text: 'How should I answer "What is your biggest weakness?" using the self-improvement structure?',
  },
];

/**
 * PromptSuggestions — Empty state suggestions to jump-start student interaction.
 *
 * @param {{ onSelectPrompt: (text: string) => void }} props
 */
export default function PromptSuggestions({ onSelectPrompt }) {
  return (
    <div className={styles.container}>
      <div className={styles.heroIcon}>🎓</div>
      <div className={styles.intro}>
        <h2>PlacePrep AI Placement Assistant</h2>
        <p>
          Ask questions grounded in our verified campus placement knowledge base. Every answer includes citations and real interview insights.
        </p>
      </div>

      <div className={styles.grid}>
        {SUGGESTIONS.map((s, idx) => (
          <div
            key={idx}
            className={styles.card}
            onClick={() => onSelectPrompt(s.text)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSelectPrompt(s.text)}
          >
            <span className={styles.category}>{s.category}</span>
            <span className={styles.promptText}>{s.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
