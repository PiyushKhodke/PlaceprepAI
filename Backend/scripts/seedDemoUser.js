/**
 * seedDemoUser.js — Seeds a demo student account with realistic placement preparation history.
 *
 * Populates:
 * 1. Demo User: demo@placeprep.ai / Password@123
 * 2. 6 Quiz Attempts across CS topics with scores showing strengths & weaknesses
 * 3. 3 Mock Interviews (Amazon, TCS, Google) with full turn feedback and topic scores
 * 4. 2 Resume Analyses demonstrating ATS score progression from 68 to 84
 * 5. Recent activity timestamps producing an active placement preparation streak
 *
 * Usage:
 *   node scripts/seedDemoUser.js
 */

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import User from '../src/models/User.js';
import QuizAttempt from '../src/models/QuizAttempt.js';
import MockInterview from '../src/models/MockInterview.js';
import ResumeAnalysis from '../src/models/ResumeAnalysis.js';
import ChatSession from '../src/models/ChatSession.js';

const DEMO_EMAIL = 'demo@placeprep.ai';
const DEMO_PASSWORD = 'Password@123';

function daysAgo(days, hours = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hours);
  return d;
}

async function run() {
  console.log('Connecting to MongoDB at:', env.MONGO_URI);
  await mongoose.connect(env.MONGO_URI);
  console.log('MongoDB connected successfully.');

  // 1. Create or update Demo Student
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  let user = await User.findOne({ email: DEMO_EMAIL });

  const profileData = {
    name: 'Demo Student',
    email: DEMO_EMAIL,
    passwordHash,
    role: 'student',
    branch: 'Computer Science & Engineering',
    graduationYear: 2026,
    targetCompanies: ['Amazon', 'TCS', 'Google'],
    targetRole: 'Software Engineer',
    weakTopics: ['Dynamic Programming', 'Operating Systems - Concurrency', 'DBMS Normalization'],
    onboardingComplete: true,
  };

  if (user) {
    Object.assign(user, profileData);
    await user.save();
    console.log(`Updated existing demo user: ${DEMO_EMAIL}`);
  } else {
    user = await User.create(profileData);
    console.log(`Created new demo user: ${DEMO_EMAIL}`);
  }

  const userId = user._id;

  // Clear previous demo history for clean idempotency
  await Promise.all([
    QuizAttempt.deleteMany({ userId }),
    MockInterview.deleteMany({ userId }),
    ResumeAnalysis.deleteMany({ userId }),
    ChatSession.deleteMany({ userId }),
  ]);
  console.log('Cleared previous demo activity records.');

  // 2. Seed 6 realistic Quiz Attempts
  const quizData = [
    {
      topic: 'DBMS',
      questions: [
        { questionText: 'What is 3NF in database normalization?', options: ['A', 'B', 'C', 'D'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: '3NF removes transitive dependencies.' },
        { questionText: 'Which index structure is best for range queries?', options: ['Hash', 'B+ Tree', 'Bitmap', 'R-Tree'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'B+ trees maintain sorted order.' },
        { questionText: 'What does ACID isolation level Serializable guarantee?', options: ['No dirty read', 'Full serial execution order', 'Read uncommitted', 'Fast writes'], correctIndex: 1, selectedIndex: 0, isCorrect: false, explanation: 'Serializable prevents phantom reads.' },
        { questionText: 'What is a foreign key?', options: ['Primary key in another table', 'Unique key', 'Candidate key', 'Composite key'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'Foreign key enforces referential integrity.' },
        { questionText: 'What is a write-ahead log used for?', options: ['Speed', 'Crash recovery & durability', 'Indexing', 'Replication only'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'WAL guarantees durability (ACID).' },
      ],
      score: 4,
      total: 5,
      percentScore: 80,
      createdAt: daysAgo(12),
    },
    {
      topic: 'Dynamic Programming',
      questions: [
        { questionText: 'What is the recurrence for 0/1 Knapsack?', options: ['O(N)', 'dp[i][w] = max(...)', 'Divide and conquer', 'Greedy'], correctIndex: 1, selectedIndex: 3, isCorrect: false, explanation: '0/1 knapsack requires optimal substructure and overlapping subproblems.' },
        { questionText: 'What is the time complexity of LCS for strings length M and N?', options: ['O(M+N)', 'O(M*N)', 'O(2^N)', 'O(log N)'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'DP grid computes M*N entries.' },
        { questionText: 'How to detect if a DP problem has optimal substructure?', options: ['Greedy choice works', 'Solution to subproblems forms overall solution', 'Randomized', 'Graph cycle'], correctIndex: 1, selectedIndex: 0, isCorrect: false, explanation: 'Optimal substructure means optimal subproblem solutions compose optimal overall.' },
        { questionText: 'What is memoization?', options: ['Top-down caching', 'Bottom-up table', 'Bitmasking', 'Pruning'], correctIndex: 0, selectedIndex: 1, isCorrect: false, explanation: 'Memoization is top-down recursive caching.' },
        { questionText: 'Which DP pattern solves Longest Increasing Subsequence in O(N log N)?', options: ['Patience sorting with binary search', 'DFS', 'Matrix multiplication', 'Two pointers'], correctIndex: 0, selectedIndex: 1, isCorrect: false, explanation: 'Binary search + tails array.' },
      ],
      score: 1,
      total: 5,
      percentScore: 20,
      createdAt: daysAgo(8),
    },
    {
      topic: 'Operating Systems',
      questions: [
        { questionText: 'What causes a deadlock?', options: ['Mutual exclusion, Hold & wait, No preemption, Circular wait', 'High CPU', 'Cache miss', 'Paging'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'Coffman conditions.' },
        { questionText: 'What is the difference between mutex and semaphore?', options: ['Mutex has ownership, semaphore is signaling', 'They are identical', 'Mutex is hardware only', 'Semaphore is OS only'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'Mutex is a locking mechanism with ownership.' },
        { questionText: 'What is thrashing in virtual memory?', options: ['Excessive paging activity', 'Fast execution', 'Thread crash', 'Corrupt memory'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'Pages swapped in and out continuously.' },
        { questionText: 'Which scheduling algorithm is non-preemptive?', options: ['FCFS', 'Round Robin', 'SRTF', 'Priority preemptive'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'First-Come First-Served runs until process yields.' },
        { questionText: 'What prevents priority inversion?', options: ['Priority inheritance protocol', 'Round robin', 'Disable interrupts', 'Spinlocks'], correctIndex: 0, selectedIndex: 1, isCorrect: false, explanation: 'Priority inheritance raises the holding process priority.' },
      ],
      score: 4,
      total: 5,
      percentScore: 80,
      createdAt: daysAgo(6),
    },
    {
      topic: 'Data Structures',
      questions: [
        { questionText: 'What is the worst case time complexity of QuickSort?', options: ['O(N log N)', 'O(N^2)', 'O(N)', 'O(log N)'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'Worst case occurs with already sorted array and bad pivot.' },
        { questionText: 'Which traversal of BST yields sorted values?', options: ['Preorder', 'Inorder', 'Postorder', 'Level order'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'Inorder (Left-Root-Right) produces ascending keys.' },
        { questionText: 'What is the time complexity of search in Red-Black Tree?', options: ['O(1)', 'O(log N)', 'O(N)', 'O(N log N)'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'Height is bounded by 2 log(N+1).' },
        { questionText: 'How is collision resolved in open addressing?', options: ['Linear probing', 'Chaining with linked list', 'Binary heap', 'Radix tree'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'Probing looks for next open slot.' },
        { questionText: 'What is the space complexity of merge sort?', options: ['O(1)', 'O(N)', 'O(log N)', 'O(N^2)'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'Auxiliary array of size N needed.' },
      ],
      score: 5,
      total: 5,
      percentScore: 100,
      createdAt: daysAgo(4),
    },
    {
      topic: 'Computer Networks',
      questions: [
        { questionText: 'Which layer does HTTP/3 run over?', options: ['TCP', 'UDP (QUIC)', 'SCTP', 'IP directly'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'HTTP/3 is built on QUIC over UDP.' },
        { questionText: 'What is SYN flood attack targeting?', options: ['TCP handshake buffer exhaustion', 'DNS cache', 'ARP table', 'SSL certificates'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'Fills backlog with half-open connections.' },
        { questionText: 'What is the purpose of subnet mask?', options: ['Identifies network portion of IP address', 'Encrypts packets', 'Speed up routing', 'Assign MAC address'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'Differentiates network and host bits.' },
        { questionText: 'What header field in IPv4 prevents infinite looping of packets?', options: ['TTL (Time to Live)', 'Checksum', 'Fragment offset', 'IHL'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: 'TTL is decremented by every router.' },
        { questionText: 'What is the default port for HTTPS?', options: ['80', '443', '8080', '22'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'Port 443 is HTTPS.' },
      ],
      score: 5,
      total: 5,
      percentScore: 100,
      createdAt: daysAgo(2),
    },
    {
      topic: 'Aptitude',
      questions: [
        { questionText: 'A train 120m long passes a pole in 6s. What is its speed in km/h?', options: ['60', '72', '80', '65'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: 'Speed = 120/6 = 20 m/s = 20 * 18/5 = 72 km/h.' },
        { questionText: 'If 12 men complete a work in 15 days, in how many days can 20 men do it?', options: ['9', '10', '12', '8'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: '12 * 15 = 20 * D => D = 9 days.' },
        { questionText: 'What is the probability of rolling a sum of 7 with two dice?', options: ['1/6', '1/12', '1/36', '5/36'], correctIndex: 0, selectedIndex: 0, isCorrect: true, explanation: '6 favorable outcomes out of 36 = 1/6.' },
        { questionText: 'A shopkeeper sells an item at 20% profit. If cost is 250, what is selling price?', options: ['280', '300', '320', '290'], correctIndex: 1, selectedIndex: 1, isCorrect: true, explanation: '250 * 1.2 = 300.' },
        { questionText: 'Find next in series: 2, 6, 12, 20, 30, ?', options: ['40', '42', '44', '48'], correctIndex: 1, selectedIndex: 0, isCorrect: false, explanation: 'Differences are +4, +6, +8, +10, +12 => 42.' },
      ],
      score: 4,
      total: 5,
      percentScore: 80,
      createdAt: daysAgo(1),
    },
  ];

  await QuizAttempt.insertMany(quizData.map((q) => ({ ...q, userId })));
  console.log(`Seeded ${quizData.length} quiz attempts.`);

  // 3. Seed 3 completed Mock Interviews
  const interviewData = [
    {
      userId,
      company: 'TCS',
      role: 'Software Engineer',
      difficulty: 'medium',
      numQuestions: 5,
      focus: ['Core Java', 'SQL', 'CS Fundamentals'],
      overallScore: 68,
      status: 'completed',
      topicScores: [
        { topic: 'Core Java', score: 7, total: 10 },
        { topic: 'SQL', score: 6, total: 10 },
        { topic: 'CS Fundamentals', score: 7, total: 10 },
      ],
      strengths: ['Clear explanation of OOP principles and method overriding.', 'Good communication.'],
      weaknesses: ['SQL joins and indexing explanation lacked depth.', 'Missed ACID properties details.'],
      improvementPlan: [
        'Review SQL query execution plans and index mechanisms.',
        'Practice concise explanations for operating system fundamentals.',
      ],
      turns: [
        {
          question: 'Explain the difference between HashMap and ConcurrentHashMap in Java.',
          topic: 'Core Java',
          answer: 'HashMap is not synchronized. ConcurrentHashMap uses bucket-level locking or CAS for thread safety.',
          score: 8,
          feedback: 'Very accurate differentiation highlighting synchronization mechanics.',
          strengths: ['Identified segment/bucket locking'],
          improvements: ['Mention null key allowance differences'],
        },
        {
          question: 'Write an SQL query to find the second highest salary from an Employee table.',
          topic: 'SQL',
          answer: 'SELECT MAX(salary) FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee);',
          score: 7,
          feedback: 'Correct subquery approach. Can also mention DENSE_RANK() window function.',
          strengths: ['Correct standard SQL'],
          improvements: ['State window function alternative'],
        },
      ],
      createdAt: daysAgo(9),
    },
    {
      userId,
      company: 'Amazon',
      role: 'Software Development Engineer',
      difficulty: 'medium',
      numQuestions: 5,
      focus: ['DSA', 'System Design', 'Leadership Principles'],
      overallScore: 78,
      status: 'completed',
      topicScores: [
        { topic: 'Data Structures', score: 8, total: 10 },
        { topic: 'Algorithms', score: 7, total: 10 },
        { topic: 'System Design Basics', score: 8, total: 10 },
      ],
      strengths: ['Structured problem solving', 'Good use of STAR method for behavioral questions.'],
      weaknesses: ['Dynamic programming optimization was initially sub-optimal.'],
      improvementPlan: [
        'Practice 2D dynamic programming grid formulations.',
        'Articulate distributed caching strategies (Redis vs Memcached).',
      ],
      turns: [
        {
          question: 'How would you design a rate limiter for an API endpoint?',
          topic: 'System Design Basics',
          answer: 'Use Token Bucket or Leaky Bucket algorithm. In distributed environment, store token counts in Redis with TTL.',
          score: 9,
          feedback: 'Excellent breakdown covering both algorithm and distributed state management in Redis.',
          strengths: ['Token bucket choice', 'Redis centralized cache'],
          improvements: ['Discuss race conditions with Redis Lua scripts'],
        },
      ],
      createdAt: daysAgo(5),
    },
    {
      userId,
      company: 'Google',
      role: 'Software Engineer',
      difficulty: 'hard',
      numQuestions: 5,
      focus: ['Advanced DSA', 'Concurrency', 'Scalability'],
      overallScore: 84,
      status: 'completed',
      topicScores: [
        { topic: 'Advanced Algorithms', score: 9, total: 10 },
        { topic: 'Concurrency', score: 8, total: 10 },
        { topic: 'Scalability', score: 8, total: 10 },
      ],
      strengths: ['Superb edge case analysis', 'Clear asymptotic complexity breakdowns (time and space).'],
      weaknesses: ['Could detail lock-free queue primitives further.'],
      improvementPlan: ['Deep dive into lock-free synchronization and memory barriers.'],
      turns: [
        {
          question: 'Explain how you would detect a cycle in a directed graph.',
          topic: 'Advanced Algorithms',
          answer: 'Use DFS with 3-color node states (White: unvisited, Gray: visiting/in current recursion stack, Black: fully visited). If we encounter a Gray neighbor, cycle exists.',
          score: 9,
          feedback: 'Spot on explanation with 3-color state representation.',
          strengths: ['Identified recursion stack cycle condition'],
          improvements: ['Mention Kahn’s topological sort alternative'],
        },
      ],
      createdAt: daysAgo(1),
    },
  ];

  await MockInterview.insertMany(interviewData);
  console.log(`Seeded ${interviewData.length} mock interviews.`);

  // 4. Seed 2 Resume Analyses (Demonstrating ATS improvement from 68 to 84)
  const resumeData = [
    {
      userId,
      targetRole: 'Software Engineer',
      targetCompany: 'Amazon',
      originalFileName: 'Resume_v1.pdf',
      extractedText: 'Education: B.Tech CSE. Projects: E-commerce app. Skills: Java, JavaScript.',
      atsScore: 68,
      scoringBreakdown: {
        formatting: 75,
        keywords: 60,
        impact: 65,
        structure: 70,
        roleFit: 70,
      },
      deterministicMetrics: {
        wordCount: 380,
        bulletCount: 12,
        quantifiedBulletRatio: 0.25,
        sectionCount: 4,
        actionVerbCount: 8,
      },
      strengths: ['Clear education credentials', 'Good core programming language keywords.'],
      gaps: ['Lacks metrics on projects', 'Few system architecture keywords.'],
      createdAt: daysAgo(11),
    },
    {
      userId,
      targetRole: 'Software Engineer',
      targetCompany: 'Amazon',
      originalFileName: 'Resume_v2_optimized.pdf',
      extractedText: 'Education: B.Tech CSE (GPA 8.8). Projects: Scalable E-commerce platform (reduced latency by 35%). Skills: Java, Spring Boot, AWS, Docker.',
      atsScore: 84,
      scoringBreakdown: {
        formatting: 90,
        keywords: 85,
        impact: 82,
        structure: 85,
        roleFit: 80,
      },
      deterministicMetrics: {
        wordCount: 490,
        bulletCount: 18,
        quantifiedBulletRatio: 0.65,
        sectionCount: 5,
        actionVerbCount: 22,
      },
      strengths: ['Strong action verbs with quantified percentage impacts', 'High keyword match for AWS, Spring Boot, and Docker.'],
      gaps: ['Could add Open Source contributions section.'],
      createdAt: daysAgo(2),
    },
  ];

  await ResumeAnalysis.insertMany(resumeData);
  console.log(`Seeded ${resumeData.length} resume analysis runs.`);

  // 5. Seed recent Chat activity to build streak
  const chatData = [
    {
      userId,
      title: 'Amazon SDE Placement Prep',
      module: 'chat',
      updatedAt: daysAgo(3),
      messages: [
        { role: 'user', content: 'What are the main rounds in Amazon SDE-1 interview?' },
        { role: 'assistant', content: 'Amazon SDE-1 consists of an Online Assessment (OA) and 3 to 4 technical rounds focusing on DSA and Leadership Principles [1].' },
      ],
    },
    {
      userId,
      title: 'Dynamic Programming Practice',
      module: 'chat',
      updatedAt: daysAgo(0, 2), // Active today
      messages: [
        { role: 'user', content: 'Explain 0/1 Knapsack problem.' },
        { role: 'assistant', content: 'The 0/1 knapsack problem finds the maximum value of items fitting in capacity W [1].' },
      ],
    },
  ];

  await ChatSession.insertMany(chatData);
  console.log(`Seeded ${chatData.length} chat sessions.`);

  console.log('\n=============================================');
  console.log(' Demo User Seeding Complete!');
  console.log(` Login Email:    ${DEMO_EMAIL}`);
  console.log(` Login Password: ${DEMO_PASSWORD}`);
  console.log('=============================================\n');

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
