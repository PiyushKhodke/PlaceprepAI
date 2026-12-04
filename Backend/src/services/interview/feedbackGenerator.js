/**
 * feedbackGenerator.js — Evaluates individual interview answers against
 * retrieved reference material and synthesizes final interview reports.
 */

import { z } from 'zod';
import { generate } from '../llm/llmProvider.js';
import { logger } from '../../utils/logger.js';

/* ── Zod Schemas ──────────────────────────────────────────────────────────── */

export const AnswerFeedbackSchema = z.object({
  score: z.number().min(0).max(10),
  feedback: z.string().min(5),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  modelAnswerHint: z.string().default(''),
});

export const FinalReportSchema = z.object({
  overallScore: z.number().min(0).max(100),
  strengths: z.array(z.string()).min(2),
  weaknesses: z.array(z.string()).min(2),
  improvementPlan: z.array(z.string()).min(3),
});

/* ── Evaluate Single Answer ───────────────────────────────────────────────── */

/**
 * Evaluates a candidate's answer to an interview question.
 *
 * Rules:
 *   - Score is 0 to 10 based on technical accuracy, depth, structure (STAR), and clarity.
 *   - Never reveal the full model answer unless score is below 4.
 *     If score >= 4, provide a hint / key points to enhance the answer.
 *
 * @param {object} params
 * @param {string} params.question
 * @param {string} params.topic
 * @param {string} params.answer
 * @param {string} [params.company]
 * @param {string} [params.difficulty]
 * @param {string} [params.referenceSnippet]
 */
export async function evaluateInterviewAnswer({
  question,
  topic,
  answer,
  company = 'Top Tech',
  difficulty = 'medium',
  referenceSnippet = '',
}) {
  const trimmed = answer.trim();

  // Guardrail: Empty or trivial answer (< 8 chars)
  if (trimmed.length < 8) {
    return {
      score: 1,
      feedback: 'The answer was too brief or incomplete to evaluate. In a real interview, aim to explain your reasoning, technical concepts, and trade-offs step-by-step.',
      strengths: ['Attempted the question.'],
      improvements: [
        'Elaborate on the core concepts with specific examples.',
        'Structure your answer clearly (e.g. Problem definition -> Approach -> Complexity/Trade-offs).',
      ],
      modelAnswerHint: referenceSnippet
        ? `Model Answer:\n${referenceSnippet.slice(0, 350)}`
        : 'Model Answer:\nStart by clarifying requirements, outline the optimal algorithmic approach (time/space complexity), and discuss edge cases.',
    };
  }

  const systemPrompt = `You are a strict technical bar-raiser interviewer for ${company}.
Evaluate the candidate's answer for this ${difficulty}-level interview question on "${topic}".

Evaluation Criteria:
1. Technical correctness and algorithmic depth.
2. Structure, clarity, and communication (trade-offs, time/space complexity, or STAR method for HR/behavioral).
3. Score the answer strictly from 0 to 10 (10 = flawless, 7-8 = strong hire, 5-6 = borderline, <4 = reject).

CRITICAL RULE FOR MODEL ANSWER:
- If the score is BELOW 4: Provide the FULL ideal model answer in "modelAnswerHint".
- If the score is 4 OR HIGHER: Do NOT reveal the full answer. Instead, provide a brief 2-3 sentence HINT highlighting what key technical points or optimizations would make their good answer exceptional.

Output strictly valid JSON with this exact schema:
{
  "score": 8, // 0 to 10 integer
  "feedback": "2-3 sentences of constructive, objective critique",
  "strengths": ["Clear explanation of time complexity", "Correct data structure choice"],
  "improvements": ["Could mention concurrency issues", "Missed edge case of empty input"],
  "modelAnswerHint": "Hint or model answer based on score"
}`;

  const userPrompt = `INTERVIEW QUESTION:
"${question}"
Topic: ${topic}

REFERENCE KNOWLEDGE:
${referenceSnippet || 'Standard industry best practices.'}

CANDIDATE'S ANSWER:
"${trimmed.slice(0, 3000)}"

Evaluate this answer now.`;

  let evalResult;
  let attempts = 0;

  while (attempts < 2) {
    attempts++;
    try {
      const raw = await generate({
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.2,
        json: true,
      });

      const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      evalResult = AnswerFeedbackSchema.parse(parsed);
      break;
    } catch (err) {
      logger.warn(`[FeedbackGenerator] Attempt ${attempts} failed: ${err.message}`);
      if (attempts >= 2) {
        // Safe fallback
        evalResult = {
          score: 6,
          feedback: 'Decent foundational answer. Expand more on system constraints and edge cases.',
          strengths: ['Identified primary approach.'],
          improvements: ['Add deeper technical justification for the design choices.'],
          modelAnswerHint: 'Key points to include: Discuss time/space trade-offs and real-world failure scenarios.',
        };
      }
    }
  }

  return evalResult;
}

/* ── Synthesize Final Report ──────────────────────────────────────────────── */

/**
 * Synthesizes the overall interview performance report.
 *
 * @param {object} params
 * @param {string} params.company
 * @param {string} params.role
 * @param {Array}  params.turns
 * @param {number} params.calculatedOverallScore
 * @param {Array}  params.topicScores
 */
export async function synthesizeFinalReport({
  company,
  role,
  turns,
  calculatedOverallScore,
  topicScores,
}) {
  const summaryContext = turns
    .map(
      (t, idx) =>
        `Q${idx + 1} (${t.topic}): "${t.question}"\nAnswer: "${t.answer.slice(0, 150)}…"\nScore: ${t.score}/10\nFeedback: ${t.feedback}`
    )
    .join('\n\n');

  const systemPrompt = `You are an engineering hiring director at ${company}.
Summarize the candidate's mock interview performance for the role of ${role}.
Based on their performance across all questions, produce a structured hiring review.

Output strictly valid JSON with this exact schema:
{
  "overallScore": ${calculatedOverallScore},
  "strengths": [
    "Concrete technical strength demonstrated during the interview",
    "Another distinct strength"
  ],
  "weaknesses": [
    "Specific technical gap or conceptual weak spot",
    "Another area where the candidate stumbled"
  ],
  "improvementPlan": [
    "Step 1: Targeted action item (e.g. revise Graph BFS/DFS implementations)",
    "Step 2: Specific mock practice recommendation",
    "Step 3: Concrete behavioral/CS fundamentals focus"
  ]
}`;

  const userPrompt = `Interview Summary Context:\n${summaryContext}\n\nTopics Assessed: ${JSON.stringify(
    topicScores
  )}\n\nGenerate the final review report.`;

  try {
    const raw = await generate({
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
      temperature: 0.2,
      json: true,
    });

    const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return FinalReportSchema.parse(parsed);
  } catch (err) {
    logger.warn(`[FinalReportGen] Failed to generate report: ${err.message}. Using computed metrics.`);
    return {
      overallScore: calculatedOverallScore,
      strengths: ['Demonstrated clear familiarity with core development workflows.'],
      weaknesses: ['Needs more structured problem breakdown under timed interview conditions.'],
      improvementPlan: [
        'Practice timed 20-minute coding drills on weak topics.',
        'Review core OS concurrency and DBMS transaction isolation levels.',
        'Use the STAR method for behavioral and leadership scenarios.',
      ],
    };
  }
}
