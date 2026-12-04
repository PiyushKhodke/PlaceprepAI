/**
 * resume.test.js — Jest unit tests for Phase 5 Resume Analyzer components.
 *
 * Tests:
 *   1. Text normalization & section segmentation heuristics
 *   2. Contact info regex extraction
 *   3. Deterministic ATS scoring algorithm (word count, bullets, metrics, action verbs, sections)
 *   4. Scanned / empty PDF error handling
 */

import {
  normalizeText,
  segmentSections,
  parseResume,
} from '../src/services/resume/parser.js';
import { extractContactInfo } from '../src/services/resume/entityExtractor.js';
import { calculateDeterministicMetrics } from '../src/services/resume/analyzer.js';

describe('Resume Parser & Normalization', () => {
  test('normalizeText normalizes whitespace, CRLF, and bullet characters', () => {
    const raw = "John Doe\r\n\r\n•  Developer   at Tech\u2022  Engineered   APIs\r\n\r\n\r\n\r\nSkills:";
    const cleaned = normalizeText(raw);

    expect(cleaned).not.toContain('\r');
    expect(cleaned).toContain('• Developer at Tech');
    expect(cleaned).toContain('• Engineered APIs');
    expect(cleaned).not.toMatch(/\n{3,}/);
  });

  test('segmentSections categorizes content under standard headings', () => {
    const sample = `
John Doe
john@example.com

EDUCATION
B.Tech in Computer Science 2024
NIT Karnataka

TECHNICAL SKILLS
Java, Python, React, Node.js

EXPERIENCE
Software Engineer Intern at Google
Built microservices

PROJECTS
PlacePrep AI
RAG placement assistant
`;

    const sections = segmentSections(sample);
    expect(sections.education).toContain('B.Tech in Computer Science');
    expect(sections.skills).toContain('Java, Python, React');
    expect(sections.experience).toContain('Software Engineer Intern');
    expect(sections.projects).toContain('PlacePrep AI');
  });

  test('parseResume rejects empty buffer with EMPTY_FILE', async () => {
    await expect(parseResume(Buffer.from(''), 'application/pdf', 'resume.pdf')).rejects.toThrow(
      'The uploaded file is empty.'
    );
  });

  test('parseResume rejects scanned/empty text with NO_EXTRACTABLE_TEXT', async () => {
    const shortBuffer = Buffer.from('Too short');
    await expect(parseResume(shortBuffer, 'text/plain', 'scanned.txt')).rejects.toThrow(
      /No extractable text found/
    );
  });

  test('parseResume rejects unsupported file extensions', async () => {
    const buffer = Buffer.from('Some text content that is long enough to pass length check');
    await expect(parseResume(buffer, 'image/png', 'resume.png')).rejects.toThrow(
      /Unsupported file format/
    );
  });
});

describe('Entity Contact Regex Extraction', () => {
  test('extracts valid email, phone number, and social links', () => {
    const text = `
Aravind Sharma
Email: aravind.sharma@example.com
Phone: +91 98765 43210
Profiles: https://github.com/aravind-dev and https://linkedin.com/in/aravind-sharma
`;

    const contact = extractContactInfo(text);
    expect(contact.email).toBe('aravind.sharma@example.com');
    expect(contact.phone).toBe('+91 98765 43210');
    expect(contact.links).toContain('https://github.com/aravind-dev');
    expect(contact.links).toContain('https://linkedin.com/in/aravind-sharma');
  });
});

describe('Deterministic ATS Scoring Metrics', () => {
  test('returns 0 or minimal score for empty text', () => {
    const result = calculateDeterministicMetrics('', {}, {});
    expect(result.wordCount).toBe(0);
    expect(result.bulletCount).toBe(0);
    expect(result.quantifiedBulletRatio).toBe(0);
    expect(result.deterministicScore).toBeLessThan(30);
  });

  test('rewards presence of all 5 standard sections', () => {
    const sections = {
      contact: 'john@example.com, +91 9876543210',
      education: 'B.Tech Computer Science 2024',
      skills: 'Java, Python, C++, React',
      projects: 'Built high performance web service with 10k users',
      experience: 'Intern at Tech Corp for 3 months',
    };

    const text = Object.values(sections).join('\n');
    const result = calculateDeterministicMetrics(text, sections);

    expect(result.sectionCount).toBe(5);
  });

  test('correctly calculates quantified bullet ratio', () => {
    const text = `
• Developed REST APIs handling 50,000 requests daily with 99.9% uptime.
• Reduced database query latency by 42% through Redis caching.
• Worked with senior team members on frontend redesign.
• Maintained legacy codebase.
`;

    const result = calculateDeterministicMetrics(text);
    expect(result.bulletCount).toBe(4);
    // 2 out of 4 bullets have numbers and percentages (50,000, 99.9%, 42%)
    expect(result.quantifiedBulletRatio).toBe(50);
  });

  test('detects strong engineering action verbs', () => {
    const text = 'Architected, implemented, optimized, and automated scalable cloud microservices, reducing latency.';
    const result = calculateDeterministicMetrics(text);
    expect(result.actionVerbCount).toBeGreaterThanOrEqual(4);
  });

  test('comprehensive quantified resume scores significantly higher than weak resume', () => {
    const strongResume = `
ARAVIND SHARMA
aravind@example.com | +91 98765 43210 | github.com/aravind | linkedin.com/in/aravind

EDUCATION
B.Tech in Computer Science and Engineering, 2025, CGPA 8.8

SKILLS
Languages: Java, Python, JavaScript, C++, SQL
Frameworks: React, Node.js, Express, Jest, Docker, Redis

EXPERIENCE
Software Engineer Intern at TechNova (May 2024 - July 2024)
• Architected scalable RESTful microservices using Node.js, processing 50,000+ daily requests with 99.9% uptime.
• Integrated Redis caching for frequent queries, decreasing average API response latency by 42%.
• Collaborated in an agile scrum team of 6 engineers; wrote unit tests using Jest, boosting coverage from 64% to 88%.
• Optimized SQL database queries, reducing query execution time by 30%.

PROJECTS
PlacePrep AI — Campus Placement Assistant
• Built full-stack Retrieval-Augmented Generation platform with MongoDB, Express, React, Node.
• Implemented hybrid search with 384-dimensional dense vector embeddings and BM25 text index.
• Engineered real-time Server-Sent Events streaming chat pipeline, cutting response latency to under 350ms.
• Deployed Docker containers to AWS ECS with automated CI/CD pipeline achieving 100% deployment reliability.
• Designed responsive user interface supporting 1,000 concurrent student test sessions.
• Implemented automated JWT authentication with zero reported security vulnerabilities.

ACHIEVEMENTS
• Winner in NITK Annual Hackathon 2023 among 120 teams.
• Solved 450+ Data Structures & Algorithms problems across LeetCode.
`;

    const weakResume = `
Name: Bob
Looking for a job in software.
I like coding and computers.
Studied at some college.
`;

    const strongSections = segmentSections(strongResume);
    const weakSections = segmentSections(weakResume);

    const strongMetrics = calculateDeterministicMetrics(strongResume, strongSections);
    const weakMetrics = calculateDeterministicMetrics(weakResume, weakSections);

    expect(strongMetrics.deterministicScore).toBeGreaterThanOrEqual(80);
    expect(weakMetrics.deterministicScore).toBeLessThan(35);
  });
});
