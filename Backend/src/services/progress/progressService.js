/**
 * progressService.js — MongoDB aggregation pipelines for student placement readiness analytics.
 *
 * Indexing Documentation:
 * 1. QuizAttempt:
 *    - `{ userId: 1, createdAt: -1 }` -> Chronological attempt trajectory & streak evaluation
 *    - `{ userId: 1, topic: 1 }`        -> Topic-wise grouping & accuracy aggregation
 *
 * 2. MockInterview:
 *    - `{ userId: 1, status: 1, createdAt: -1 }` -> Filter for completed sessions & sort by date
 *
 * 3. ResumeAnalysis:
 *    - `{ userId: 1, createdAt: -1 }` -> Historical ATS score evolution
 *
 * 4. ChatSession:
 *    - `{ userId: 1, updatedAt: -1 }` -> Activity dates tracking for streak calculation
 */

import mongoose from 'mongoose';
import QuizAttempt from '../../models/QuizAttempt.js';
import MockInterview from '../../models/MockInterview.js';
import ResumeAnalysis from '../../models/ResumeAnalysis.js';
import ChatSession from '../../models/ChatSession.js';
import User from '../../models/User.js';
import { logger } from '../../utils/logger.js';

/**
 * Calculates current continuous day streak and active dates in the last 30 days.
 * @param {Date[]} dates - Array of activity timestamps
 * @returns {{ currentStreak: number, activeDaysLast30: number, activityDates: string[] }}
 */
function calculateStreak(dates = []) {
  if (!dates.length) {
    return { currentStreak: 0, activeDaysLast30: 0, activityDates: [] };
  }

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Normalize all dates to YYYY-MM-DD
  const dateSet = new Set();
  dates.forEach((d) => {
    if (!d) return;
    const dt = new Date(d);
    if (!isNaN(dt.getTime())) {
      dateSet.add(dt.toISOString().slice(0, 10));
    }
  });

  const activeDates = Array.from(dateSet).sort().reverse();

  // Active days in last 30 days
  const activeDaysLast30 = activeDates.filter((ds) => new Date(ds) >= thirtyDaysAgo).length;

  // Compute consecutive streak from today or yesterday backwards
  let currentStreak = 0;
  let checkDate = new Date();
  let checkKey = checkDate.toISOString().slice(0, 10);

  // If not active today, check if active yesterday to continue unbroken streak
  if (!dateSet.has(checkKey)) {
    checkDate.setDate(checkDate.getDate() - 1);
    checkKey = checkDate.toISOString().slice(0, 10);
  }

  while (dateSet.has(checkKey)) {
    currentStreak += 1;
    checkDate.setDate(checkDate.getDate() - 1);
    checkKey = checkDate.toISOString().slice(0, 10);
  }

  return {
    currentStreak,
    activeDaysLast30,
    activityDates: activeDates,
  };
}

/**
 * Aggregates complete student progress summary across quizzes, mock interviews, resumes, and activity.
 * @param {string} userId - Mongo ObjectId of student
 * @returns {Promise<object>}
 */
export async function getStudentProgressSummary(userId) {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  // Fetch student profile
  const user = await User.findById(userObjectId)
    .select('name email branch graduationYear targetCompanies targetRole weakTopics')
    .lean();

  /* ── 1. Quiz Performance Aggregation ─────────────────────────────────── */
  const [quizTimeline, topicAccuracyAgg] = await Promise.all([
    // Timeline of attempts (accuracy over time)
    QuizAttempt.aggregate([
      { $match: { userId: userObjectId } },
      { $sort: { createdAt: 1 } },
      {
        $project: {
          _id: 1,
          topic: 1,
          score: 1,
          total: 1,
          percentScore: 1,
          date: '$createdAt',
        },
      },
    ]),

    // Topic-wise accuracy grouping
    QuizAttempt.aggregate([
      { $match: { userId: userObjectId } },
      {
        $group: {
          _id: '$topic',
          totalAttempts: { $sum: 1 },
          totalQuestions: { $sum: '$total' },
          correctQuestions: { $sum: '$score' },
          avgScorePercent: { $avg: '$percentScore' },
        },
      },
      {
        $project: {
          topic: '$_id',
          _id: 0,
          totalAttempts: 1,
          totalQuestions: 1,
          correctQuestions: 1,
          accuracy: {
            $cond: [
              { $gt: ['$totalQuestions', 0] },
              { $round: [{ $multiply: [{ $divide: ['$correctQuestions', '$totalQuestions'] }, 100] }] },
              { $round: '$avgScorePercent' },
            ],
          },
        },
      },
      { $sort: { accuracy: 1 } },
    ]),
  ]);

  /* ── 2. Mock Interview Trend Aggregation ──────────────────────────────── */
  const interviewTrend = await MockInterview.aggregate([
    { $match: { userId: userObjectId, status: 'completed' } },
    { $sort: { createdAt: 1 } },
    {
      $project: {
        _id: 1,
        company: 1,
        role: 1,
        difficulty: 1,
        overallScore: 1,
        topicScores: 1,
        date: '$createdAt',
      },
    },
  ]);

  /* ── 3. Resume ATS Score Evolution Aggregation ───────────────────────── */
  const resumeTrend = await ResumeAnalysis.aggregate([
    { $match: { userId: userObjectId } },
    { $sort: { createdAt: 1 } },
    {
      $project: {
        _id: 1,
        targetRole: 1,
        targetCompany: 1,
        atsScore: 1,
        scoringBreakdown: 1,
        date: '$createdAt',
      },
    },
  ]);

  /* ── 4. Activity Streak Aggregation ───────────────────────────────────── */
  const [quizDates, interviewDates, resumeDates, chatDates] = await Promise.all([
    QuizAttempt.find({ userId: userObjectId }).select('createdAt').lean(),
    MockInterview.find({ userId: userObjectId }).select('createdAt').lean(),
    ResumeAnalysis.find({ userId: userObjectId }).select('createdAt').lean(),
    ChatSession.find({ userId: userObjectId }).select('updatedAt').lean(),
  ]);

  const allTimestamps = [
    ...quizDates.map((q) => q.createdAt),
    ...interviewDates.map((i) => i.createdAt),
    ...resumeDates.map((r) => r.createdAt),
    ...chatDates.map((c) => c.updatedAt),
  ];

  const streak = calculateStreak(allTimestamps);

  /* ── 5. Totals & High-Level KPIs ──────────────────────────────────────── */
  const quizzesTaken = quizTimeline.length;
  const questionsAnswered = quizTimeline.reduce((acc, q) => acc + (q.total || 0), 0);
  const correctQuestions = quizTimeline.reduce((acc, q) => acc + (q.score || 0), 0);
  const avgQuizAccuracy = quizzesTaken > 0 && questionsAnswered > 0
    ? Math.round((correctQuestions / questionsAnswered) * 100)
    : 0;

  const mockInterviewsTaken = interviewTrend.length;
  const avgInterviewScore = mockInterviewsTaken > 0
    ? Math.round(interviewTrend.reduce((acc, i) => acc + (i.overallScore || 0), 0) / mockInterviewsTaken)
    : 0;

  const resumesAnalyzed = resumeTrend.length;
  const latestAtsScore = resumesAnalyzed > 0 ? resumeTrend[resumeTrend.length - 1].atsScore : null;
  const bestAtsScore = resumesAnalyzed > 0
    ? Math.max(...resumeTrend.map((r) => r.atsScore || 0))
    : null;

  return {
    user: {
      name: user?.name || '',
      email: user?.email || '',
      branch: user?.branch || '',
      graduationYear: user?.graduationYear || null,
      targetCompanies: user?.targetCompanies || [],
      targetRole: user?.targetRole || '',
    },
    quizAccuracyOverTime: quizTimeline.map((q) => ({
      date: q.date,
      percentScore: q.percentScore,
      topic: q.topic,
    })),
    topicsCovered: {
      count: topicAccuracyAgg.length,
      topics: topicAccuracyAgg.map((t) => t.topic),
    },
    topicAccuracy: topicAccuracyAgg,
    interviewTrend: interviewTrend.map((i) => ({
      date: i.date,
      overallScore: i.overallScore,
      company: i.company,
      role: i.role,
      topicScores: i.topicScores,
    })),
    resumeTrend: resumeTrend.map((r) => ({
      date: r.date,
      atsScore: r.atsScore,
      targetRole: r.targetRole,
      breakdown: r.scoringBreakdown,
    })),
    weakTopics: user?.weakTopics || [],
    activityStreak: {
      currentStreak: streak.currentStreak,
      activeDaysLast30: streak.activeDaysLast30,
      activityDates: streak.activityDates,
    },
    totals: {
      quizzesTaken,
      mockInterviewsTaken,
      resumesAnalyzed,
      questionsAnswered,
      avgQuizAccuracy,
      avgInterviewScore,
      latestAtsScore,
      bestAtsScore,
    },
  };
}

/**
 * Generates prioritized next-best action recommendations tailored to the student.
 * @param {string} userId
 * @returns {Promise<Array<{type: string, title: string, description: string, actionUrl: string, topic?: string, company?: string}>>}
 */
export async function getRecommendations(userId) {
  const user = await User.findById(userId).select('weakTopics targetCompanies targetRole').lean();
  const recommendations = [];

  const weakTopics = user?.weakTopics || [];
  const targetCompanies = user?.targetCompanies || [];
  const targetRole = user?.targetRole || 'Software Engineer';

  // 1. Weak topic remediation
  if (weakTopics.length > 0) {
    const primaryWeak = weakTopics[0];
    recommendations.push({
      type: 'quiz',
      priority: 'high',
      title: `Practice Quiz: ${primaryWeak}`,
      description: `Your scores indicate weakness in ${primaryWeak}. Complete a 5-question targeted quiz to strengthen your concepts.`,
      actionUrl: `/chat?action=quiz&topic=${encodeURIComponent(primaryWeak)}`,
      topic: primaryWeak,
    });

    if (weakTopics.length > 1) {
      const secondaryWeak = weakTopics[1];
      recommendations.push({
        type: 'concept_review',
        priority: 'medium',
        title: `Ask AI Tutor about ${secondaryWeak}`,
        description: `Explore top placement questions and clear up tricky doubts about ${secondaryWeak}.`,
        actionUrl: `/chat?query=${encodeURIComponent(`Explain key interview questions on ${secondaryWeak} with citations`)}`,
        topic: secondaryWeak,
      });
    }
  } else {
    recommendations.push({
      type: 'quiz',
      priority: 'medium',
      title: 'Take a CS Fundamentals Diagnostic Quiz',
      description: 'Test your grasp across OS, DBMS, and Computer Networks with an adaptive quiz.',
      actionUrl: '/chat?action=quiz&topic=CS%20Fundamentals',
      topic: 'CS Fundamentals',
    });
  }

  // 2. Company-specific interview prep recommendation
  if (targetCompanies.length > 0) {
    const targetComp = targetCompanies[0];
    recommendations.push({
      type: 'interview',
      priority: 'high',
      title: `Mock Interview for ${targetComp}`,
      description: `Simulate a realistic ${targetRole} technical interview calibrated to ${targetComp}'s actual hiring patterns.`,
      actionUrl: `/interview?company=${encodeURIComponent(targetComp)}&role=${encodeURIComponent(targetRole)}`,
      company: targetComp,
    });

    recommendations.push({
      type: 'company_prep',
      priority: 'medium',
      title: `Review ${targetComp} Rounds & Checklist`,
      description: `Inspect frequently asked questions and round breakdown for ${targetComp}.`,
      actionUrl: `/company?company=${encodeURIComponent(targetComp)}`,
      company: targetComp,
    });
  } else {
    recommendations.push({
      type: 'interview',
      priority: 'medium',
      title: 'Practice a General Tech Mock Interview',
      description: 'Run through standard DSA and system design questions with instant AI evaluation.',
      actionUrl: '/interview',
    });
  }

  // 3. Resume enhancement check
  const latestResume = await ResumeAnalysis.findOne({ userId }).sort({ createdAt: -1 }).lean();
  if (!latestResume) {
    recommendations.push({
      type: 'resume',
      priority: 'high',
      title: 'Upload Resume for ATS Score',
      description: 'Get an instant ATS compatibility score, identify missing skills, and rewrite weak bullet points.',
      actionUrl: '/resume',
    });
  } else if (latestResume.atsScore < 75) {
    recommendations.push({
      type: 'resume',
      priority: 'medium',
      title: `Improve ATS Score (Currently ${latestResume.atsScore}/100)`,
      description: 'Apply the suggested bullet rewrites and address missing keywords to reach 85+ score.',
      actionUrl: '/resume',
    });
  }

  return recommendations;
}
