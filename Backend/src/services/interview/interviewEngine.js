/**
 * interviewEngine.js — State machine and orchestrator for turn-based Mock Interviews.
 *
 * State Machine Lifecycle:
 *   [START] -> (in_progress, turn 0)
 *            -> [ANSWER] -> evaluate -> adaptive next question -> (turn 1 ... N)
 *            -> [FINISH] -> synthesize report -> update weakTopics -> (completed)
 *
 * Guardrails:
 *   - Idle timeout: sessions idle > 45 minutes are marked 'abandoned'.
 *   - Answer length capped at 4000 characters.
 *   - Question count strictly bounded between 5 and 10.
 *   - State transition validation (rejects answering completed or abandoned sessions).
 */

import MockInterview from '../../models/MockInterview.js';
import Chunk from '../../models/Chunk.js';
import User from '../../models/User.js';
import { evaluateInterviewAnswer, synthesizeFinalReport } from './feedbackGenerator.js';
import { generate } from '../llm/llmProvider.js';
import { AppError } from '../../middleware/errorHandler.js';
import { logger } from '../../utils/logger.js';

const IDLE_TIMEOUT_MS = 45 * 60 * 1000; // 45 minutes
const MAX_ANSWER_LENGTH = 4000;

export const QUESTION_TYPES = [
  'technical concept',
  'coding/logic',
  'project-based',
  'scenario-based',
  'HR/behavioral',
];

const DEFAULT_ROLE_TOPICS = {
  frontend: [
    'JavaScript & Event Loop',
    'React & State Management',
    'Browser Rendering & Web Performance',
    'REST APIs & Async Data Fetching',
    'Web Accessibility & Security',
    'Data Structures & Problem Solving',
  ],
  backend: [
    'Data Structures & Algorithms',
    'Databases, Indexing & Transactions',
    'REST/API Design & Authentication',
    'Operating Systems & Concurrency',
    'Caching, Queues & System Architecture',
    'Error Handling & Observability',
  ],
  data: [
    'Python & Data Manipulation',
    'SQL & Query Optimization',
    'Probability & Statistics',
    'Machine Learning Fundamentals',
    'Model Evaluation & Overfitting',
    'Data Pipelines & Feature Engineering',
  ],
  default: [
    'Data Structures & Algorithms',
    'Operating Systems',
    'DBMS & SQL',
    'Computer Networks',
    'Object-Oriented Design',
    'System Architecture',
  ],
};

const FALLBACK_BANK = [
  {
    qType: 'coding/logic',
    topic: 'Data Structures & Algorithms',
    question:
      'Design a data structure for a rate limiter that allows at most K requests in any sliding T-second window per user. Walk through your time and space complexity.',
  },
  {
    qType: 'technical concept',
    topic: 'Operating Systems',
    question:
      'Suppose a multi-threaded service shows high CPU usage despite low request throughput. How would you distinguish lock contention from false sharing or excessive context switching?',
  },
  {
    qType: 'technical concept',
    topic: 'DBMS & SQL',
    question:
      'Why might a query with an indexed column still perform a full table scan, and how would you diagnose and fix it in production?',
  },
  {
    qType: 'project-based',
    topic: 'System Architecture',
    question:
      'Walk through the trickiest bug or performance bottleneck you hit in one of your projects. What alternatives did you rule out and why?',
  },
  {
    qType: 'scenario-based',
    topic: 'System Architecture',
    question:
      'An API endpoint your team owns suddenly spikes from 40ms to 2.5s p95 latency after a minor deployment, with no increase in traffic. How do you isolate the root cause step by step?',
  },
  {
    qType: 'HR/behavioral',
    topic: 'Behavioral & Leadership (STAR)',
    question:
      'Tell me about a time you realized mid-way through a task that your initial technical approach would not scale or meet the deadline. What did you do next?',
  },
  {
    qType: 'coding/logic',
    topic: 'Data Structures & Algorithms',
    question:
      'Given a stream of unsorted integers where you can only hold M items in memory, how would you continuously report the approximate median or top-K largest elements?',
  },
  {
    qType: 'scenario-based',
    topic: 'DBMS & SQL',
    question:
      'Two concurrent checkout requests try to claim the last item in stock at the exact same millisecond. Compare optimistic vs pessimistic locking for handling this.',
  },
];

/* ── Dynamic Prompt & Variety Helpers ─────────────────────────────────────── */

/**
 * Return company-specific interview depth and style guidance.
 */
export function getCompanyStyle(company = '') {
  const normalized = company.trim().toLowerCase();

  if (normalized.includes('amazon')) {
    return 'Amazon: deep problem-solving, optimal complexity, leadership-principle behavioral questions, probing follow-ups.';
  }
  if (/(google|microsoft|meta|facebook|apple|netflix|uber|atlassian|adobe|flipkart)/.test(normalized)) {
    return `${company}: high engineering bar — algorithmic rigor, optimal time/space complexity, edge-case depth, scalable design trade-offs, and ownership follow-ups.`;
  }
  if (/(tcs|wipro|infosys|cognizant|accenture|capgemini|hcl|tech mahindra)/.test(normalized)) {
    return 'TCS/Wipro/Infosys: fundamentals-focused (OOPs, DBMS, OS basics), simple coding/logic, HR basics — nothing advanced.';
  }

  return `${company || 'Tech Company'}: balanced role-relevant fundamentals, practical coding/logic, project depth, and clear communication.`;
}

/**
 * Map internal difficulty enum to prompt label.
 */
export function formatDifficulty(difficulty = 'medium') {
  switch (String(difficulty).toLowerCase()) {
    case 'easy':
      return 'EASY-TO-MEDIUM';
    case 'hard':
      return 'HARD';
    case 'medium':
    default:
      return 'MEDIUM';
  }
}

/**
 * Build the topic pool tailored to the requested role and user-selected focus areas.
 */
export function getRoleTopicPool(role = 'Software Engineer', focus = []) {
  const cleanedFocus = Array.isArray(focus) ? focus.map((t) => t.trim()).filter(Boolean) : [];
  if (cleanedFocus.length > 0) {
    return cleanedFocus;
  }

  const r = String(role).toLowerCase();
  if (/(frontend|react|ui|web)/.test(r)) return DEFAULT_ROLE_TOPICS.frontend;
  if (/(backend|api|node|java|spring|distributed)/.test(r)) return DEFAULT_ROLE_TOPICS.backend;
  if (/(data|ml|ai|machine learning|analyst)/.test(r)) return DEFAULT_ROLE_TOPICS.data;
  return DEFAULT_ROLE_TOPICS.default;
}

/**
 * Pick a question type randomly while guaranteeing no two consecutive turns share a type.
 */
export function pickQuestionType(previousType = null) {
  const candidates = previousType
    ? QUESTION_TYPES.filter((t) => t !== previousType)
    : QUESTION_TYPES;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Pick a random focus topic for this turn, favoring unasked topics and avoiding back-to-back repeats.
 */
export function pickFocusTopic({ role, focus, qType, previousTopics = [] }) {
  if (qType === 'HR/behavioral') {
    const behavioral = (focus || []).find((t) => /hr|behavior|star|leadership/i.test(t));
    return behavioral || 'Behavioral & Leadership (STAR)';
  }

  const pool = getRoleTopicPool(role, focus).filter((t) => !/hr|behavior/i.test(t));
  const effectivePool = pool.length > 0 ? pool : getRoleTopicPool(role, focus);
  const lastTopic = previousTopics.at(-1);

  const unseen = effectivePool.filter((t) => !previousTopics.includes(t));
  const candidates =
    unseen.length > 0
      ? unseen
      : effectivePool.length > 1 && lastTopic
      ? effectivePool.filter((t) => t !== lastTopic)
      : effectivePool;

  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Clean LLM output so only the single interview question remains (no preamble or numbering).
 */
export function cleanQuestionOutput(raw = '') {
  let text = String(raw).trim();
  text = text.replace(/^```[\w]*\s*/i, '').replace(/```$/i, '').trim();
  text = text.replace(/^(sure[,!.]?\s*(here('?s| is).*?:)?\s*)/i, '').trim();
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    text = text.slice(1, -1).trim();
  }
  text = text.replace(/^(question\s*\d*\s*[:.-]\s*)/i, '').trim();
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

/**
 * Build the system and user prompts for generating a single fresh interview question.
 */
export function buildNextQuestionPrompt({
  role,
  company,
  difficulty,
  style,
  qNo,
  total,
  qType,
  topic,
  seed,
  askedQuestionsList = [],
  retrievedContext = '',
}) {
  const system = `You are an experienced campus-placement interviewer conducting a realistic mock interview.

STRICT RULES:
1. Generate NEW, original questions every time. Never reuse or paraphrase a question from earlier in this session.
2. Ask exactly ONE question and stop so the candidate can answer.
3. Tailor every question to the given ROLE, COMPANY, and DIFFICULTY. Do not ask questions outside the role's domain.
4. Follow the COMPANY STYLE guide for question depth and type.
5. Use the RANDOM FOCUS TOPIC given in this turn. Do not default to the most common textbook question for that topic — pick an unusual angle on it.
6. If CONTEXT (retrieved interview experiences) is provided, use it only as inspiration for style and difficulty. Do NOT copy its questions verbatim — create a fresh variation.
7. Vary question types across the session: technical concept, coding/logic, project-based, scenario-based, HR/behavioral.
8. Output ONLY the question text itself — no extra preamble, no "Sure, here's a question", no "Question X:" label, and no feedback.`;

  const askedBlock =
    askedQuestionsList.length > 0
      ? askedQuestionsList.map((q, i) => `${i + 1}. ${q}`).join('\n')
      : 'None yet.';

  const user = `ROLE: ${role}
COMPANY: ${company}
DIFFICULTY: ${formatDifficulty(difficulty)}
COMPANY STYLE: ${style}
QUESTION NUMBER: ${qNo} of ${total}
QUESTION TYPE THIS TURN: ${qType}
RANDOM FOCUS TOPIC: ${topic}
RANDOM SEED: ${seed}

QUESTIONS ALREADY ASKED (do not repeat or paraphrase these):
${askedBlock}

CONTEXT FROM KNOWLEDGE BASE (inspiration only — do not copy questions from this):
${retrievedContext || 'No specific KB excerpts available — draw from realistic industry placement interviews.'}

Generate the next interview question now.`;

  return { system, user };
}

/**
 * Sample random relevant chunks from the Knowledge Base for fresh inspiration each turn.
 */
async function retrieveInspirationContext({ company, topic, qType, limit = 4 }) {
  const sourceTypes =
    qType === 'HR/behavioral'
      ? ['hr_questions', 'interview_experience']
      : ['interview_experience', 'cs_fundamentals', 'company_guide'];

  const orClauses = [
    company ? { 'metadata.company': new RegExp(escapeRegex(company), 'i') } : null,
    topic ? { 'metadata.topic': new RegExp(escapeRegex(topic.split(/[&,]/)[0].trim()), 'i') } : null,
    { 'metadata.sourceType': { $in: sourceTypes } },
  ].filter(Boolean);

  try {
    const chunks = await Chunk.aggregate([
      { $match: { flagged: { $ne: true }, $or: orClauses } },
      { $sample: { size: limit } },
    ]);

    return chunks
      .map(
        (c, i) =>
          `[${i + 1}] (${c.metadata?.company || 'General'} · ${c.metadata?.topic || 'Tech'}): ${String(
            c.text || ''
          ).slice(0, 260)}`
      )
      .join('\n\n');
  } catch (err) {
    logger.warn(`[InterviewEngine] Context sampling failed: ${err.message}`);
    return '';
  }
}

function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Generate a single fresh, non-repeating question for the current turn.
 */
async function generateNextInterviewQuestion({
  company,
  role,
  difficulty,
  focus,
  qNo,
  total,
  previousType = null,
  previousTopics = [],
  askedQuestionsList = [],
}) {
  const qType = pickQuestionType(previousType);
  const topic = pickFocusTopic({ role, focus, qType, previousTopics });
  const style = getCompanyStyle(company);
  const seed = Math.floor(Math.random() * 1_000_000);
  const retrievedContext = await retrieveInspirationContext({ company, topic, qType });

  const { system, user } = buildNextQuestionPrompt({
    role,
    company,
    difficulty,
    style,
    qNo,
    total,
    qType,
    topic,
    seed,
    askedQuestionsList,
    retrievedContext,
  });

  try {
    const raw = await generate({
      system,
      messages: [{ role: 'user', content: user }],
      temperature: 0.85,
      json: false,
    });

    const cleaned = cleanQuestionOutput(raw);
    if (cleaned.length >= 15 && !askedQuestionsList.some((q) => q.toLowerCase() === cleaned.toLowerCase())) {
      return { question: cleaned, topic, questionType: qType };
    }
  } catch (err) {
    logger.warn(`[InterviewEngine] LLM question generation failed (turn ${qNo}): ${err.message}`);
  }

  // Fallback: pick an unasked question matching qType/topic if possible
  const normalizedAsked = new Set(askedQuestionsList.map((q) => q.toLowerCase()));
  const unasked = FALLBACK_BANK.filter((item) => !normalizedAsked.has(item.question.toLowerCase()));
  const pool = unasked.length > 0 ? unasked : FALLBACK_BANK;
  const preferred = pool.filter((item) => item.qType === qType);
  const chosenPool = preferred.length > 0 ? preferred : pool;
  const fallback = chosenPool[Math.floor(Math.random() * chosenPool.length)];

  return {
    question: fallback.question,
    topic: fallback.topic || topic,
    questionType: fallback.qType || qType,
  };
}

/**
 * Fetch recent questions asked to this user across prior sessions to prevent cross-session repeats.
 */
async function getRecentUserQuestions(userId, limit = 15) {
  try {
    const recentSessions = await MockInterview.find({ userId })
      .sort({ createdAt: -1 })
      .limit(4)
      .select('turns.question')
      .lean();

    const questions = [];
    for (const s of recentSessions) {
      for (const t of s.turns || []) {
        if (t.question) questions.push(t.question);
      }
    }
    return questions.slice(0, limit);
  } catch {
    return [];
  }
}

/* ── Engine Methods ───────────────────────────────────────────────────────── */

/**
 * Start a new mock interview session.
 */
export async function startInterview({
  userId,
  company = 'Amazon',
  role = 'Software Engineer',
  difficulty = 'medium',
  numQuestions = 5,
  focus = [],
}) {
  const boundedCount = Math.min(10, Math.max(5, Number(numQuestions) || 5));
  const recentQuestions = await getRecentUserQuestions(userId);

  const firstTurn = await generateNextInterviewQuestion({
    company,
    role,
    difficulty,
    focus,
    qNo: 1,
    total: boundedCount,
    previousType: null,
    previousTopics: [],
    askedQuestionsList: recentQuestions,
  });

  const turns = [
    {
      question: firstTurn.question,
      topic: firstTurn.topic,
      questionType: firstTurn.questionType,
      answer: '',
      feedback: '',
      score: 0,
      strengths: [],
      improvements: [],
      modelAnswerHint: '',
    },
  ];

  const interview = await MockInterview.create({
    userId,
    company,
    role,
    difficulty,
    numQuestions: boundedCount,
    focus,
    turns,
    currentTurnIndex: 0,
    status: 'in_progress',
  });

  logger.info(`[Mock Interview] Started session ${interview._id} (${company} - ${role}) for user=${userId}`);

  return {
    interviewId: interview._id,
    company: interview.company,
    role: interview.role,
    difficulty: interview.difficulty,
    currentTurnIndex: 0,
    totalQuestions: boundedCount,
    firstQuestion: {
      question: turns[0].question,
      topic: turns[0].topic,
    },
  };
}

/**
 * Submit an answer for the current interview turn.
 */
export async function submitTurnAnswer({ interviewId, userId, answer }) {
  const interview = await MockInterview.findById(interviewId);

  if (!interview) {
    throw new AppError('Mock interview session not found.', 404, 'NOT_FOUND');
  }

  if (String(interview.userId) !== String(userId)) {
    throw new AppError('Unauthorized access to this interview session.', 403, 'FORBIDDEN');
  }

  // Guardrail 1: Session state check
  if (interview.status !== 'in_progress') {
    throw new AppError(
      `Cannot answer a session that is already ${interview.status}.`,
      400,
      'INVALID_SESSION_STATE'
    );
  }

  // Guardrail 2: Idle timeout check (45 mins)
  const lastActive = new Date(interview.updatedAt).getTime();
  if (Date.now() - lastActive > IDLE_TIMEOUT_MS) {
    interview.status = 'abandoned';
    await interview.save();
    throw new AppError(
      'This interview session has timed out due to 45 minutes of inactivity and is marked abandoned.',
      400,
      'SESSION_EXPIRED'
    );
  }

  // Guardrail 3: Answer length check
  const trimmed = (answer || '').trim();
  if (trimmed.length > MAX_ANSWER_LENGTH) {
    throw new AppError(`Answer is too long (max ${MAX_ANSWER_LENGTH} characters).`, 400, 'ANSWER_TOO_LONG');
  }

  const currentIdx = interview.currentTurnIndex;
  const currentTurn = interview.turns[currentIdx];

  if (!currentTurn) {
    throw new AppError('All questions in this session have already been answered. Please finish the interview.', 400);
  }

  // Retrieve brief KB reference snippet for grounded evaluation
  const referenceSnippet = await retrieveInspirationContext({
    company: interview.company,
    topic: currentTurn.topic,
    qType: currentTurn.questionType,
    limit: 2,
  });

  // Evaluate candidate answer
  const evaluation = await evaluateInterviewAnswer({
    question: currentTurn.question,
    topic: currentTurn.topic,
    answer: trimmed,
    company: interview.company,
    difficulty: interview.difficulty,
    referenceSnippet,
  });

  // Record turn evaluation
  currentTurn.answer = trimmed;
  currentTurn.score = evaluation.score;
  currentTurn.feedback = evaluation.feedback;
  currentTurn.strengths = evaluation.strengths;
  currentTurn.improvements = evaluation.improvements;
  currentTurn.modelAnswerHint = evaluation.modelAnswerHint;
  currentTurn.answeredAt = new Date();

  // Advance turn
  interview.currentTurnIndex += 1;
  const totalQuestions = interview.numQuestions || interview.turns.length;
  const isFinished = interview.currentTurnIndex >= totalQuestions;

  let nextTurn = null;
  if (!isFinished) {
    // Support legacy sessions that already pre-populated all turns, otherwise generate dynamically
    if (interview.turns[interview.currentTurnIndex]) {
      nextTurn = interview.turns[interview.currentTurnIndex];
    } else {
      const askedInSession = interview.turns.map((t) => t.question).filter(Boolean);
      const recentPrior = await getRecentUserQuestions(userId, 10);
      const askedQuestionsList = [...new Set([...askedInSession, ...recentPrior])];

      const generatedNext = await generateNextInterviewQuestion({
        company: interview.company,
        role: interview.role,
        difficulty: interview.difficulty,
        focus: interview.focus,
        qNo: interview.currentTurnIndex + 1,
        total: totalQuestions,
        previousType: currentTurn.questionType || null,
        previousTopics: interview.turns.map((t) => t.topic).filter(Boolean),
        askedQuestionsList,
      });

      interview.turns.push({
        question: generatedNext.question,
        topic: generatedNext.topic,
        questionType: generatedNext.questionType,
        answer: '',
        feedback: '',
        score: 0,
        strengths: [],
        improvements: [],
        modelAnswerHint: '',
      });
      nextTurn = interview.turns[interview.currentTurnIndex];
    }
  }

  await interview.save();

  return {
    interviewId: interview._id,
    turnIndex: currentIdx,
    score: evaluation.score,
    feedback: evaluation.feedback,
    strengths: evaluation.strengths,
    improvements: evaluation.improvements,
    modelAnswerHint: evaluation.modelAnswerHint,
    isLastQuestion: isFinished,
    nextQuestion: nextTurn
      ? {
          question: nextTurn.question,
          topic: nextTurn.topic,
          turnIndex: interview.currentTurnIndex,
        }
      : null,
  };
}

/**
 * Finish the interview, compute aggregate topic scores, generate final report, and update weak topics.
 */
export async function finishInterviewSession({ interviewId, userId }) {
  const interview = await MockInterview.findById(interviewId);

  if (!interview) {
    throw new AppError('Mock interview session not found.', 404, 'NOT_FOUND');
  }

  if (String(interview.userId) !== String(userId)) {
    throw new AppError('Unauthorized access to this interview session.', 403, 'FORBIDDEN');
  }

  // If already completed, return existing report
  if (interview.status === 'completed') {
    return {
      interviewId: interview._id,
      overallScore: interview.overallScore,
      topicScores: interview.topicScores,
      strengths: interview.strengths,
      weaknesses: interview.weaknesses,
      improvementPlan: interview.improvementPlan,
      status: 'completed',
    };
  }

  const answeredTurns = interview.turns.filter((t) => t.answer && t.answer.trim().length > 0);

  if (answeredTurns.length === 0) {
    throw new AppError('Cannot finish an interview with zero answered questions.', 400);
  }

  // 1. Overall Score (scaled to 100)
  const totalPoints = answeredTurns.reduce((sum, t) => sum + (t.score || 0), 0);
  const maxPossiblePoints = answeredTurns.length * 10;
  const overallScore = Math.round((totalPoints / maxPossiblePoints) * 100);

  // 2. Topic-wise scores
  const topicMap = new Map();
  for (const t of answeredTurns) {
    const topic = t.topic || 'General Technical';
    if (!topicMap.has(topic)) {
      topicMap.set(topic, { points: 0, count: 0 });
    }
    const cur = topicMap.get(topic);
    cur.points += t.score || 0;
    cur.count += 1;
  }

  const topicScores = Array.from(topicMap.entries()).map(([topic, data]) => {
    const percent = Math.round((data.points / (data.count * 10)) * 100);
    return {
      topic,
      score: percent,
      total: data.count,
    };
  });

  // 3. Synthesize final report with LLM
  const report = await synthesizeFinalReport({
    company: interview.company,
    role: interview.role,
    turns: answeredTurns,
    calculatedOverallScore: overallScore,
    topicScores,
  });

  interview.overallScore = overallScore;
  interview.topicScores = topicScores;
  interview.strengths = report.strengths;
  interview.weaknesses = report.weaknesses;
  interview.improvementPlan = report.improvementPlan;
  interview.status = 'completed';

  await interview.save();

  // 4. Adaptive learning loop: update user's weakTopics
  const user = await User.findById(userId);
  if (user) {
    user.weakTopics = user.weakTopics || [];

    for (const ts of topicScores) {
      const topicLower = ts.topic.toLowerCase().trim();
      if (ts.score < 60) {
        // Add to weak topics if not present
        if (!user.weakTopics.some((t) => t.toLowerCase() === topicLower)) {
          user.weakTopics.push(ts.topic.trim());
        }
      } else if (ts.score >= 80) {
        // Mastered topic - remove from weak topics
        user.weakTopics = user.weakTopics.filter((t) => t.toLowerCase() !== topicLower);
      }
    }

    await user.save();
    logger.info(`[Interview] Updated weakTopics for user=${userId}: ${JSON.stringify(user.weakTopics)}`);
  }

  return {
    interviewId: interview._id,
    overallScore,
    topicScores,
    strengths: report.strengths,
    weaknesses: report.weaknesses,
    improvementPlan: report.improvementPlan,
    weakTopics: user?.weakTopics || [],
    status: 'completed',
  };
}
