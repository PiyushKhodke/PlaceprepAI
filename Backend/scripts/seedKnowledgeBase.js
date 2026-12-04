/**
 * seedKnowledgeBase.js — Idempotent seed script for PlacePrep AI knowledge base.
 *
 * Usage:
 *   npm run seed
 *
 * Behaviour:
 *   • Reads all files from Backend/data/seed/
 *   • For each file, checks if a Document with the same title already exists
 *   • If exists: skips (idempotent) unless --replace flag is passed
 *   • Runs the full ingest pipeline: extract → chunk → embed → store
 *   • Prints a summary table with chunk counts per sourceType
 *
 * Synthetic data disclaimer:
 *   All seed content is clearly labelled synthetic sample data created for
 *   development and testing purposes. No website content was scraped.
 */

import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

import { env } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { logger } from '../src/utils/logger.js';
import { warmUp } from '../src/services/rag/embedder.js';
import { ingestDocument } from '../src/services/rag/ingest.js';
import Document from '../src/models/Document.js';
import User from '../src/models/User.js';
import Chunk from '../src/models/Chunk.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.join(__dirname, '..', 'data', 'seed');

/* ── Seed manifest ────────────────────────────────────────────────────────── */
// Each entry maps a seed file to its Document metadata.
// company/role/year/topic are stored as metadata on every chunk.

const SEED_MANIFEST = [
  {
    file: 'interview-tcs-2024.md',
    title: 'TCS NQT Interview Experience — CSE 2024',
    sourceType: 'interview_experience',
    company: 'TCS',
    role: 'Software Engineer',
    topic: 'campus_placement',
    year: 2024,
  },
  {
    file: 'interview-infosys-2024.md',
    title: 'Infosys InfyTQ Interview Experience — ECE 2024',
    sourceType: 'interview_experience',
    company: 'Infosys',
    role: 'Systems Engineer',
    topic: 'campus_placement',
    year: 2024,
  },
  {
    file: 'interview-wipro-2024.md',
    title: 'Wipro NLTH Interview Experience — IT 2024',
    sourceType: 'interview_experience',
    company: 'Wipro',
    role: 'Project Engineer',
    topic: 'campus_placement',
    year: 2024,
  },
  {
    file: 'interview-amazon-2024.md',
    title: 'Amazon SDE Intern Interview Experience — CSE 2024',
    sourceType: 'interview_experience',
    company: 'Amazon',
    role: 'SDE Intern',
    topic: 'campus_placement',
    year: 2024,
  },
  {
    file: 'interview-accenture-2024.md',
    title: 'Accenture ASE Interview Experience — Mechanical 2024',
    sourceType: 'interview_experience',
    company: 'Accenture',
    role: 'Application Support Engineer',
    topic: 'campus_placement',
    year: 2024,
  },
  {
    file: 'interview-cognizant-2024.md',
    title: 'Cognizant GenC Interview Experience — CSE 2024',
    sourceType: 'interview_experience',
    company: 'Cognizant',
    role: 'Programmer Analyst Trainee',
    topic: 'campus_placement',
    year: 2024,
  },
  {
    file: 'aptitude-questions.json',
    title: 'Aptitude Question Bank — Quantitative Reasoning',
    sourceType: 'aptitude',
    company: '',
    role: '',
    topic: 'quantitative_aptitude',
    year: 2024,
  },
  {
    file: 'hr-questions.json',
    title: 'HR Interview Questions — Complete Guide for Campus Placements',
    sourceType: 'hr_questions',
    company: '',
    role: '',
    topic: 'hr_interview',
    year: 2024,
  },
  {
    file: 'cs-fundamentals.json',
    title: 'CS Fundamentals — OS, DBMS, Computer Networks, OOP Q&A',
    sourceType: 'cs_fundamentals',
    company: '',
    role: '',
    topic: 'cs_fundamentals',
    year: 2024,
  },
  {
    file: 'resume-guide.md',
    title: 'Resume Writing Guide for Campus Placements 2024',
    sourceType: 'resume_guide',
    company: '',
    role: '',
    topic: 'resume_writing',
    year: 2024,
  },
];

/* ── MIME type helper ─────────────────────────────────────────────────────── */
function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.pdf':  return 'application/pdf';
    case '.docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.md':   return 'text/markdown';
    case '.txt':  return 'text/plain';
    case '.json': return 'application/json';
    default:      throw new Error(`Unknown file extension: ${ext}`);
  }
}

/* ── Get or create a system admin user for uploadedBy ────────────────────── */
async function getSystemUser() {
  let user = await User.findOne({ email: 'seed@placeprep.internal' });
  if (!user) {
    const bcrypt = (await import('bcryptjs')).default;
    user = await User.create({
      name: 'Seed Bot',
      email: 'seed@placeprep.internal',
      passwordHash: await bcrypt.hash('SeedBot@1234!', 10),
      role: 'admin',
      onboardingComplete: true,
    });
    logger.info('[Seed] Created system seed user');
  }
  return user;
}

/* ── Main ─────────────────────────────────────────────────────────────────── */
async function main() {
  const replaceExisting = process.argv.includes('--replace');

  console.log('\n╔══════════════════════════════════════════════════════╗');
  console.log('║  PlacePrep AI — Knowledge Base Seed Script           ║');
  console.log('║  (Synthetic sample data — not scraped)               ║');
  console.log('╚══════════════════════════════════════════════════════╝\n');

  // Connect DB
  await connectDB();
  logger.info('[Seed] Connected to MongoDB');

  // Warm up embedder (download model if needed)
  logger.info('[Seed] Warming up embedding model…');
  await warmUp();

  // Get/create system user
  const systemUser = await getSystemUser();

  // Tracking
  const results = [];
  const sourceTypeCounts = {};

  for (const entry of SEED_MANIFEST) {
    const filePath = path.join(SEED_DIR, entry.file);

    if (!fs.existsSync(filePath)) {
      logger.warn(`[Seed] File not found, skipping: ${entry.file}`);
      results.push({ title: entry.title, status: 'SKIPPED (file missing)', chunks: 0 });
      continue;
    }

    // Idempotency check
    const existing = await Document.findOne({ title: entry.title });
    if (existing && !replaceExisting) {
      logger.info(`[Seed] Skipping (already exists): "${entry.title}"`);
      results.push({ title: entry.title, status: 'SKIPPED (exists)', chunks: existing.chunkCount });
      sourceTypeCounts[entry.sourceType] = (sourceTypeCounts[entry.sourceType] || 0) + existing.chunkCount;
      continue;
    }

    // Delete existing if replacing
    if (existing && replaceExisting) {
      await Chunk.deleteMany({ documentId: existing._id });
      await Document.findByIdAndDelete(existing._id);
      logger.info(`[Seed] Replaced existing document: "${entry.title}"`);
    }

    try {
      // Create Document record
      const doc = await Document.create({
        title: entry.title,
        sourceType: entry.sourceType,
        company: entry.company,
        role: entry.role,
        topic: entry.topic,
        year: entry.year,
        originalFileName: entry.file,
        uploadedBy: systemUser._id,
        status: 'pending',
      });

      // Read file buffer
      const buffer = fs.readFileSync(filePath);
      const mimeType = getMimeType(entry.file);

      // Run ingestion
      const result = await ingestDocument({
        documentId: doc._id,
        buffer,
        mimeType,
        metadata: {
          company: entry.company,
          role: entry.role,
          topic: entry.topic,
          year: entry.year,
          sourceType: entry.sourceType,
          title: entry.title,
        },
      });

      results.push({ title: entry.title, status: '✓ INGESTED', chunks: result.chunksCreated });
      sourceTypeCounts[entry.sourceType] = (sourceTypeCounts[entry.sourceType] || 0) + result.chunksCreated;

      console.log(`  ✓ ${entry.title} → ${result.chunksCreated} chunks (${result.durationMs} ms)`);
    } catch (err) {
      logger.error(`[Seed] Failed: ${entry.title} — ${err.message}`);
      results.push({ title: entry.title, status: `✗ FAILED: ${err.message}`, chunks: 0 });
    }
  }

  // Summary table
  console.log('\n══════════════════════════════════════════════════════════════');
  console.log('  SEED SUMMARY');
  console.log('══════════════════════════════════════════════════════════════');
  console.log(`  ${'Title'.padEnd(55)} ${'Status'.padEnd(20)} Chunks`);
  console.log('  ' + '─'.repeat(80));
  for (const r of results) {
    console.log(`  ${r.title.slice(0,54).padEnd(55)} ${r.status.padEnd(20)} ${r.chunks}`);
  }

  console.log('\n  CHUNKS BY SOURCE TYPE:');
  for (const [type, count] of Object.entries(sourceTypeCounts)) {
    console.log(`    ${type.padEnd(25)}: ${count} chunks`);
  }

  const totalChunks = Object.values(sourceTypeCounts).reduce((a, b) => a + b, 0);
  console.log(`\n  TOTAL: ${totalChunks} chunks across ${results.length} documents`);
  console.log('══════════════════════════════════════════════════════════════\n');

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('[Seed] Fatal error:', err);
  process.exit(1);
});
