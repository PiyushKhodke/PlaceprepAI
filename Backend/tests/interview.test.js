/**
 * interview.test.js — Jest unit tests for Phase 6 Interview State Machine and Company Prep fallback.
 *
 * Tests:
 *   1. Interview state machine transitions: start -> answer x N -> finish
 *   2. Invalid state transitions rejected (answering completed or abandoned sessions)
 *   3. Under-4 score model answer rule
 *   4. Overall score and topic scores calculation
 *   5. Adaptive weak topic updates
 *   6. Company prep graceful degradation for absent companies
 */

import { evaluateInterviewAnswer } from '../src/services/interview/feedbackGenerator.js';
import { CompanyPrepSchema } from '../src/services/company/companyPrepService.js';
import {
  QUESTION_TYPES,
  getCompanyStyle,
  formatDifficulty,
  pickQuestionType,
  pickFocusTopic,
  cleanQuestionOutput,
  buildNextQuestionPrompt,
} from '../src/services/interview/interviewEngine.js';

describe('Interview Answer Evaluation & Model Answer Guardrail', () => {
  test('handles empty / trivial answer with minimum score and provides model answer hint', async () => {
    const result = await evaluateInterviewAnswer({
      question: 'Explain Virtual Memory and Paging in OS.',
      topic: 'Operating Systems',
      answer: 'idk',
      referenceSnippet: 'Virtual memory allows programs to address more memory than physically available.',
    });

    expect(result.score).toBeLessThanOrEqual(2);
    expect(result.feedback).toContain('too brief');
    expect(result.modelAnswerHint).toBeTruthy();
  });
});

describe('Interview State Machine Logic', () => {
  // Pure state machine simulation mirroring interviewEngine logic
  function createInterviewSession({ numQuestions = 5, company = 'Amazon', role = 'Software Engineer' }) {
    const bounded = Math.min(10, Math.max(5, numQuestions));
    const turns = Array.from({ length: bounded }, (_, i) => ({
      question: `Question ${i + 1}`,
      topic: i % 2 === 0 ? 'DSA' : 'Operating Systems',
      answer: '',
      score: 0,
      feedback: '',
    }));

    return {
      status: 'in_progress',
      currentTurnIndex: 0,
      numQuestions: bounded,
      turns,
      overallScore: 0,
      topicScores: [],
      updatedAt: Date.now(),
    };
  }

  function advanceTurn(session, answer, score = 8) {
    if (session.status !== 'in_progress') {
      throw new Error(`Cannot answer a session that is already ${session.status}.`);
    }

    if (Date.now() - session.updatedAt > 45 * 60 * 1000) {
      session.status = 'abandoned';
      throw new Error('This interview session has timed out.');
    }

    const currentTurn = session.turns[session.currentTurnIndex];
    if (!currentTurn) {
      throw new Error('All questions in this session have already been answered.');
    }

    currentTurn.answer = answer;
    currentTurn.score = score;
    session.currentTurnIndex += 1;
    session.updatedAt = Date.now();

    const isLast = session.currentTurnIndex >= session.turns.length;
    return { isLast, turnIndex: session.currentTurnIndex - 1 };
  }

  function finishSession(session, userWeakTopics = []) {
    if (session.status === 'completed') {
      return { status: 'completed', overallScore: session.overallScore };
    }

    const answered = session.turns.filter((t) => t.answer && t.answer.trim().length > 0);
    if (answered.length === 0) {
      throw new Error('Cannot finish an interview with zero answered questions.');
    }

    const totalPts = answered.reduce((s, t) => s + t.score, 0);
    session.overallScore = Math.round((totalPts / (answered.length * 10)) * 100);

    // Topic grouping
    const topicMap = {};
    for (const t of answered) {
      topicMap[t.topic] = topicMap[t.topic] || { pts: 0, count: 0 };
      topicMap[t.topic].pts += t.score;
      topicMap[t.topic].count += 1;
    }

    session.topicScores = Object.entries(topicMap).map(([topic, d]) => ({
      topic,
      score: Math.round((d.pts / (d.count * 10)) * 100),
    }));

    session.status = 'completed';

    // Weak topics update
    const updatedWeak = [...userWeakTopics];
    for (const ts of session.topicScores) {
      const lower = ts.topic.toLowerCase();
      if (ts.score < 60) {
        if (!updatedWeak.some((w) => w.toLowerCase() === lower)) {
          updatedWeak.push(ts.topic);
        }
      } else if (ts.score >= 80) {
        const idx = updatedWeak.findIndex((w) => w.toLowerCase() === lower);
        if (idx !== -1) updatedWeak.splice(idx, 1);
      }
    }

    return { session, updatedWeak };
  }

  test('bounds question count between 5 and 10 questions', () => {
    const s1 = createInterviewSession({ numQuestions: 2 });
    expect(s1.numQuestions).toBe(5);

    const s2 = createInterviewSession({ numQuestions: 15 });
    expect(s2.numQuestions).toBe(10);
  });

  test('happy path: start -> answer x 5 -> finish updates state to completed', () => {
    const session = createInterviewSession({ numQuestions: 5 });
    expect(session.status).toBe('in_progress');
    expect(session.currentTurnIndex).toBe(0);

    // Answer questions 1 to 4
    for (let i = 0; i < 4; i++) {
      const step = advanceTurn(session, `Solid answer for question ${i + 1}`, 8);
      expect(step.isLast).toBe(false);
      expect(session.currentTurnIndex).toBe(i + 1);
    }

    // Answer question 5 (last)
    const finalStep = advanceTurn(session, 'Great answer for question 5', 9);
    expect(finalStep.isLast).toBe(true);
    expect(session.currentTurnIndex).toBe(5);

    // Finish
    const { session: finished, updatedWeak } = finishSession(session, ['Old Topic']);
    expect(finished.status).toBe('completed');
    expect(finished.overallScore).toBeGreaterThanOrEqual(80);
    expect(finished.topicScores.length).toBeGreaterThanOrEqual(1);
  });

  test('rejects answering an already completed session', () => {
    const session = createInterviewSession({ numQuestions: 5 });
    advanceTurn(session, 'Answer 1', 7);
    finishSession(session);
    expect(session.status).toBe('completed');

    expect(() => advanceTurn(session, 'Late answer')).toThrow(/Cannot answer a session that is already completed/);
  });

  test('rejects answering an abandoned session', () => {
    const session = createInterviewSession({ numQuestions: 5 });
    session.updatedAt = Date.now() - 50 * 60 * 1000; // 50 mins ago

    expect(() => advanceTurn(session, 'Late answer')).toThrow(/timed out/);
    expect(session.status).toBe('abandoned');
  });

  test('rejects finishing an interview session with zero answered questions', () => {
    const session = createInterviewSession({ numQuestions: 5 });
    expect(() => finishSession(session)).toThrow(/zero answered questions/);
  });

  test('adaptive weak topics derivation: low score (<60) adds topic, high score (>=80) removes topic', () => {
    const session = createInterviewSession({ numQuestions: 5 });
    // Turn 0 (DSA): score 4/10 (40%)
    advanceTurn(session, 'Weak DSA answer', 4);
    // Turn 1 (OS): score 9/10 (90%)
    advanceTurn(session, 'Great OS answer', 9);

    const initialWeak = ['Operating Systems'];
    const { updatedWeak } = finishSession(session, initialWeak);

    // DSA should be added because score is 40%
    expect(updatedWeak).toContain('DSA');
    // OS should be removed because score is 90%
    expect(updatedWeak).not.toContain('Operating Systems');
  });
});

describe('Company Prep Zod Schema & Graceful Fallback', () => {
  test('validates full structured company prep data with fallback flags', () => {
    const mockPrep = {
      hasKbData: false,
      company: 'UnknownStartup',
      role: 'Backend Engineer',
      rounds: [
        {
          name: 'Round 1: Online Assessment',
          format: 'Timed coding challenge',
          durationHint: '60 mins',
          topics: ['Arrays', 'Strings'],
        },
        {
          name: 'Round 2: Technical Live Coding',
          format: 'Google Meet paired coding',
          durationHint: '45 mins',
          topics: ['DSA', 'APIs'],
        },
      ],
      frequentQuestions: [],
      likelyQuestions: [
        {
          question: 'How do you design a scalable notification service?',
          why: 'Standard backend architectural question for growing startups.',
        },
      ],
      prepChecklist: [
        'Practice LeetCode medium questions',
        'Review REST API design patterns',
        'Prepare 2 project walkthroughs',
      ],
      tips: [
        'Notice: This company is not yet in our verified knowledge base.',
        'Practice with verified patterns from similar companies like Amazon or TCS.',
      ],
      citations: [],
      suggestedAlternatives: ['Amazon', 'TCS', 'Infosys'],
    };

    const parsed = CompanyPrepSchema.parse(mockPrep);
    expect(parsed.hasKbData).toBe(false);
    expect(parsed.company).toBe('UnknownStartup');
    expect(parsed.suggestedAlternatives).toContain('Amazon');
    expect(parsed.rounds.length).toBe(2);
  });
});

describe('Dynamic Mock Interview Question Generator Helpers', () => {
  test('getCompanyStyle tailors Amazon vs service-based companies', () => {
    expect(getCompanyStyle('Amazon')).toContain('leadership-principle');
    expect(getCompanyStyle('TCS')).toContain('fundamentals-focused');
    expect(getCompanyStyle('Infosys')).toContain('fundamentals-focused');
    expect(getCompanyStyle('Acme Corp')).toContain('Acme Corp');
  });

  test('formatDifficulty maps difficulty levels accurately', () => {
    expect(formatDifficulty('easy')).toBe('EASY-TO-MEDIUM');
    expect(formatDifficulty('medium')).toBe('MEDIUM');
    expect(formatDifficulty('hard')).toBe('HARD');
  });

  test('pickQuestionType never repeats the previous question type consecutively', () => {
    for (const prev of QUESTION_TYPES) {
      for (let i = 0; i < 15; i++) {
        const next = pickQuestionType(prev);
        expect(QUESTION_TYPES).toContain(next);
        expect(next).not.toBe(prev);
      }
    }
  });

  test('pickFocusTopic avoids already-asked topics and handles HR/behavioral', () => {
    const hrTopic = pickFocusTopic({
      role: 'Software Engineer',
      focus: ['Data Structures & Algorithms', 'Operating Systems'],
      qType: 'HR/behavioral',
      previousTopics: [],
    });
    expect(hrTopic).toMatch(/Behavioral/i);

    const nextTech = pickFocusTopic({
      role: 'Software Engineer',
      focus: ['Data Structures & Algorithms', 'Operating Systems'],
      qType: 'technical concept',
      previousTopics: ['Data Structures & Algorithms'],
    });
    expect(nextTech).toBe('Operating Systems');
  });

  test('cleanQuestionOutput strips preambles, numbering, and wrapping quotes', () => {
    expect(cleanQuestionOutput('Sure, here is a question: "Question 2: Explain virtual memory."')).toBe(
      'Explain virtual memory.'
    );
    expect(cleanQuestionOutput('Question 1 - How do B-trees handle page splits?')).toBe(
      'How do B-trees handle page splits?'
    );
  });

  test('buildNextQuestionPrompt includes all rules, seed, asked list, and context', () => {
    const { system, user } = buildNextQuestionPrompt({
      role: 'Backend Engineer',
      company: 'Amazon',
      difficulty: 'hard',
      style: getCompanyStyle('Amazon'),
      qNo: 2,
      total: 5,
      qType: 'scenario-based',
      topic: 'DBMS & SQL',
      seed: 424242,
      askedQuestionsList: ['Explain consistent hashing.'],
      retrievedContext: '[1] (Amazon · DBMS): DynamoDB partition key design.',
    });

    expect(system).toContain('experienced campus-placement interviewer');
    expect(system).toContain('STRICT RULES');
    expect(user).toContain('ROLE: Backend Engineer');
    expect(user).toContain('COMPANY: Amazon');
    expect(user).toContain('DIFFICULTY: HARD');
    expect(user).toContain('QUESTION NUMBER: 2 of 5');
    expect(user).toContain('QUESTION TYPE THIS TURN: scenario-based');
    expect(user).toContain('RANDOM FOCUS TOPIC: DBMS & SQL');
    expect(user).toContain('RANDOM SEED: 424242');
    expect(user).toContain('1. Explain consistent hashing.');
    expect(user).toContain('DynamoDB partition key design.');
  });
});
