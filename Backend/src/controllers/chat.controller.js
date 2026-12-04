/**
 * chat.controller.js — Chat session management, streaming RAG conversation,
 * quiz generation & scoring, and chunk feedback tracking.
 */

import { z } from 'zod';
import ChatSession from '../models/ChatSession.js';
import Feedback from '../models/Feedback.js';
import Chunk from '../models/Chunk.js';
import QuizAttempt from '../models/QuizAttempt.js';
import User from '../models/User.js';
import { runRag, streamRag } from '../services/rag/ragPipeline.js';
import { generate } from '../services/llm/llmProvider.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

/* ── Zod Schemas ──────────────────────────────────────────────────────────── */

export const createSessionSchema = z.object({
  title: z.string().max(100).optional().default('New Chat'),
  module: z.enum(['chat', 'company_prep', 'resume', 'interview', 'quiz']).optional().default('chat'),
});

export const messageSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty').max(2000, 'Message too long'),
});

export const generateQuizSchema = z.object({
  topic: z.string().max(100).optional().default(''),
});

export const submitQuizSchema = z.object({
  topic: z.string().min(1, 'Topic is required'),
  questions: z.array(
    z.object({
      questionText: z.string(),
      options: z.array(z.string()).length(4),
      correctIndex: z.number().int().min(0).max(3),
      selectedIndex: z.number().int().min(0).max(3).nullable(),
      explanation: z.string().optional().default(''),
    })
  ).min(1, 'At least 1 question is required'),
});

export const feedbackSchema = z.object({
  messageId: z.string().min(1, 'messageId is required'),
  sessionId: z.string().optional(),
  rating: z.union([z.literal(1), z.literal(-1)]),
  comment: z.string().max(500).optional().default(''),
  chunkIds: z.array(z.string()).optional().default([]),
  module: z.string().optional().default('chat'),
});

const QuizQuestionsSchema = z.object({
  topic: z.string().default('General Placement Prep'),
  questions: z.array(
    z.object({
      questionText: z.string(),
      options: z.array(z.string()).length(4),
      correctIndex: z.number().int().min(0).max(3),
      explanation: z.string(),
    })
  ).min(1).max(5),
});

/* ── Helper: get user profile for RAG personalisation ─────────────────────── */
async function getUserProfile(userId) {
  try {
    return await User.findById(userId)
      .select('name branch targetCompanies weakTopics targetRole')
      .lean();
  } catch {
    return null;
  }
}

/* ── Session Controllers ─────────────────────────────────────────────────── */

/**
 * GET /api/v1/chat/sessions
 * List all chat sessions for the logged-in user.
 */
export async function getSessions(req, res, next) {
  try {
    const sessions = await ChatSession.find({ userId: req.user.id })
      .select('_id title module createdAt updatedAt messages')
      .sort({ updatedAt: -1 })
      .lean();

    const formatted = sessions.map((s) => ({
      _id: s._id,
      title: s.title,
      module: s.module,
      messageCount: s.messages?.length ?? 0,
      lastMessage: s.messages?.at(-1)?.content?.slice(0, 100) ?? '',
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));

    res.json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/chat/sessions
 * Create a new chat session.
 */
export async function createSession(req, res, next) {
  try {
    const { title, module } = createSessionSchema.parse(req.body);

    const session = await ChatSession.create({
      userId: req.user.id,
      title,
      module,
      messages: [],
    });

    res.status(201).json({ success: true, data: session });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/chat/sessions/:id
 * Retrieve a specific chat session with its full message history.
 */
export async function getSessionById(req, res, next) {
  try {
    const session = await ChatSession.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!session) {
      throw new AppError('Chat session not found', 404, 'NOT_FOUND');
    }

    res.json({ success: true, data: session });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/chat/sessions/:id
 * Delete a chat session.
 */
export async function deleteSession(req, res, next) {
  try {
    const session = await ChatSession.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!session) {
      throw new AppError('Chat session not found', 404, 'NOT_FOUND');
    }

    res.json({ success: true, data: { message: 'Session deleted successfully' } });
  } catch (err) {
    next(err);
  }
}

/* ── Messaging Controllers ───────────────────────────────────────────────── */

/**
 * POST /api/v1/chat/sessions/:id/message
 * Send a message and return the complete JSON RAG response.
 */
export async function sendMessage(req, res, next) {
  try {
    const { message } = messageSchema.parse(req.body);
    const session = await ChatSession.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!session) {
      throw new AppError('Chat session not found', 404, 'NOT_FOUND');
    }

    // Build history for RAG from existing messages (max last 10 turns)
    const history = session.messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // Record user message
    session.messages.push({
      role: 'user',
      content: message,
    });

    // Auto-title session if still named 'New Chat'
    if (session.title === 'New Chat') {
      session.title = message.slice(0, 40) + (message.length > 40 ? '…' : '');
    }

    const userProfile = await getUserProfile(req.user.id);
    const result = await runRag({
      query: message,
      user: userProfile,
      history,
      mode: session.module,
    });

    // Record assistant response with citations
    const assistantMsg = {
      role: 'assistant',
      content: result.answer,
      citations: result.citations,
    };
    session.messages.push(assistantMsg);

    await session.save();

    const savedAssistantMsg = session.messages.at(-1);

    res.json({
      success: true,
      data: {
        message: savedAssistantMsg,
        citations: result.citations,
        timings: result.timings,
        sessionId: session._id,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/chat/sessions/:id/stream
 * Stream the assistant response using Server-Sent Events (SSE).
 */
export async function streamMessage(req, res, next) {
  try {
    const { message } = messageSchema.parse(req.body);
    const session = await ChatSession.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!session) {
      throw new AppError('Chat session not found', 404, 'NOT_FOUND');
    }

    // History for RAG
    const history = session.messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // Save user message immediately
    session.messages.push({
      role: 'user',
      content: message,
    });
    if (session.title === 'New Chat') {
      session.title = message.slice(0, 40) + (message.length > 40 ? '…' : '');
    }
    await session.save();

    const userProfile = await getUserProfile(req.user.id);

    // Setup SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 15_000);

    const cleanup = () => {
      clearInterval(keepAlive);
    };
    req.on('close', cleanup);

    let fullAnswer = '';
    let citations = [];
    let timings = {};

    try {
      for await (const event of streamRag({ query: message, user: userProfile, history })) {
        if (typeof event === 'string') {
          fullAnswer += event;
          res.write(`event: token\ndata: ${JSON.stringify({ token: event })}\n\n`);
        } else if (event?.type === 'done') {
          citations = event.citations || [];
          timings = event.timings || {};
        }
      }

      // Persist assistant message in DB
      session.messages.push({
        role: 'assistant',
        content: fullAnswer,
        citations,
      });
      await session.save();

      const savedMsg = session.messages.at(-1);

      // Emit done event with metadata
      res.write(
        `event: done\ndata: ${JSON.stringify({
          messageId: savedMsg._id,
          sessionId: session._id,
          citations,
          timings,
        })}\n\n`
      );
    } catch (streamErr) {
      logger.error(`[Chat Stream Error] ${streamErr.message}`);
      res.write(`event: error\ndata: ${JSON.stringify({ message: streamErr.message })}\n\n`);
    } finally {
      cleanup();
      res.end();
    }
  } catch (err) {
    if (!res.headersSent) {
      next(err);
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ message: err.message })}\n\n`);
      res.end();
    }
  }
}

/* ── Quiz Generation & Scoring ───────────────────────────────────────────── */

/**
 * POST /api/v1/chat/sessions/:id/quiz/generate
 * Generates MCQs dynamically from the chat context or specific topic.
 */
export async function generateQuiz(req, res, next) {
  try {
    const { topic } = generateQuizSchema.parse(req.body);
    const session = await ChatSession.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!session) {
      throw new AppError('Chat session not found', 404, 'NOT_FOUND');
    }

    // Context from last few turns
    const recentContext = session.messages
      .slice(-6)
      .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
      .join('\n\n')
      .slice(0, 3000);

    const quizTopic = topic || 'Placement Preparation & Campus Interviews';

    const systemPrompt = `You are an expert technical interviewer and placement quiz generator.
Generate 4 challenging, realistic multiple-choice questions (MCQs) for campus placement preparation.
Base the questions on the provided context if relevant, or the topic: "${quizTopic}".

Format your response strictly as a JSON object matching this schema:
{
  "topic": "${quizTopic}",
  "questions": [
    {
      "questionText": "Detailed question text",
      "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
      "correctIndex": 0,
      "explanation": "Clear, informative explanation of why this answer is correct and others are wrong"
    }
  ]
}
Only output the JSON object with no markdown wrappers or other commentary.`;

    const userPrompt = `Context:\n${recentContext || 'General technical and aptitude preparation.'}\n\nPlease generate 4 MCQs for topic: ${quizTopic}.`;

    let quizJson;
    let attempts = 0;
    while (attempts < 2) {
      attempts++;
      try {
        const raw = await generate({
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.3,
          json: true,
        });

        // Clean any code fences
        const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        quizJson = QuizQuestionsSchema.parse(parsed);
        break;
      } catch (e) {
        logger.warn(`[QuizGen] Attempt ${attempts} failed: ${e.message}`);
        if (attempts >= 2) throw new AppError('Failed to generate quiz. Please try again.', 500);
      }
    }

    res.json({
      success: true,
      data: quizJson,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/chat/quiz/submit
 * Submit quiz answers, record QuizAttempt, and adaptively update user's weakTopics.
 */
export async function submitQuiz(req, res, next) {
  try {
    const { topic, questions } = submitQuizSchema.parse(req.body);

    let score = 0;
    const total = questions.length;

    const evaluatedQuestions = questions.map((q) => {
      const isCorrect = q.selectedIndex === q.correctIndex;
      if (isCorrect) score += 1;
      return {
        questionText: q.questionText,
        options: q.options,
        correctIndex: q.correctIndex,
        selectedIndex: q.selectedIndex,
        isCorrect,
        explanation: q.explanation || '',
      };
    });

    const percentScore = Math.round((score / total) * 100);

    // Save QuizAttempt
    const attempt = await QuizAttempt.create({
      userId: req.user.id,
      topic,
      questions: evaluatedQuestions,
      score,
      total,
      percentScore,
    });

    // Adaptive weak topic derivation:
    // If score < 60% → mark topic as weak
    // If score >= 80% → remove topic from weak list
    const user = await User.findById(req.user.id);
    if (user) {
      user.weakTopics = user.weakTopics || [];
      const topicLower = topic.toLowerCase().trim();

      if (percentScore < 60) {
        const alreadyWeak = user.weakTopics.some((t) => t.toLowerCase() === topicLower);
        if (!alreadyWeak) {
          user.weakTopics.push(topic.trim());
        }
      } else if (percentScore >= 80) {
        user.weakTopics = user.weakTopics.filter((t) => t.toLowerCase() !== topicLower);
      }
      await user.save();
    }

    res.json({
      success: true,
      data: {
        attemptId: attempt._id,
        score,
        total,
        percentScore,
        weakTopics: user?.weakTopics || [],
      },
    });
  } catch (err) {
    next(err);
  }
}

/* ── Feedback & Chunk Flagging ───────────────────────────────────────────── */

/**
 * POST /api/v1/chat/feedback
 * Records thumbs up/down feedback.
 * If an answer is downvoted (-1), increments the flagCount of cited Chunks.
 * If flagCount >= 3, automatically sets flagged = true for admin review.
 */
export async function feedbackHandler(req, res, next) {
  try {
    const { messageId, sessionId, rating, comment, chunkIds, module } = feedbackSchema.parse(req.body);

    const feedback = await Feedback.create({
      userId: req.user.id,
      messageId,
      sessionId,
      rating,
      comment,
      chunkIds,
      module,
    });

    // If downvoted, update chunks
    if (rating === -1 && Array.isArray(chunkIds) && chunkIds.length > 0) {
      for (const cid of chunkIds) {
        try {
          const chunk = await Chunk.findById(cid);
          if (chunk) {
            chunk.flagCount = (chunk.flagCount || 0) + 1;
            if (chunk.flagCount >= 3) {
              chunk.flagged = true;
              logger.warn(`[Feedback] Chunk ${cid} flagged for admin review (downvotes: ${chunk.flagCount})`);
            }
            await chunk.save();
          }
        } catch (chunkErr) {
          logger.warn(`[Feedback] Failed to update chunk flag ${cid}: ${chunkErr.message}`);
        }
      }
    }

    res.json({
      success: true,
      data: {
        feedbackId: feedback._id,
        message: 'Feedback recorded successfully',
      },
    });
  } catch (err) {
    next(err);
  }
}
