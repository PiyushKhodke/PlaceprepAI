/**
 * resume.controller.js — Controller for Resume Analysis, History, and Retrieval.
 *
 * Privacy Note:
 *   Uploaded binary files are processed in-memory (multer MemoryStorage) and
 *   are NEVER stored on disk or in the database. Only normalized text,
 *   extracted entities, and ATS evaluation metrics are persisted.
 */

import multer from 'multer';
import ResumeAnalysis from '../models/ResumeAnalysis.js';
import User from '../models/User.js';
import { parseResume } from '../services/resume/parser.js';
import { extractEntities } from '../services/resume/entityExtractor.js';
import { analyzeResume } from '../services/resume/analyzer.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';

/* ── Multer In-Memory Upload Configuration ────────────────────────────────── */

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
    ];

    const lowerName = file.originalname.toLowerCase();
    const isAllowedExt =
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.docx') ||
      lowerName.endsWith('.doc') ||
      lowerName.endsWith('.txt');

    if (allowedMimes.includes(file.mimetype) || isAllowedExt) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          'Invalid file type. Only PDF (.pdf), Word (.docx), and plain text (.txt) files up to 5 MB are allowed.',
          400,
          'INVALID_FILE_TYPE'
        ),
        false
      );
    }
  },
});

export const uploadResumeMiddleware = upload.single('resume');

/* ── Controllers ──────────────────────────────────────────────────────────── */

/**
 * POST /api/v1/resume/analyze
 * Multipart file upload + optional targetRole and targetCompany.
 */
export async function analyzeResumeHandler(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('No resume file uploaded. Please attach a file named "resume".', 400, 'NO_FILE');
    }

    const { targetRole = '', targetCompany = '' } = req.body || {};
    const originalFileName = req.file.originalname || 'resume.pdf';

    logger.info(
      `[Resume Controller] Analyzing resume "${originalFileName}" for user=${req.user.id} role="${targetRole}" company="${targetCompany}"`
    );

    // 1. Parse text from buffer
    const { normalizedText, sections } = await parseResume(
      req.file.buffer,
      req.file.mimetype,
      originalFileName
    );

    // 2. Extract structured entities (regex contact info + LLM JSON)
    const entities = await extractEntities(normalizedText);

    // 3. Analyze against placement guidelines and calculate blended ATS score
    const analysisResult = await analyzeResume({
      text: normalizedText,
      sections,
      entities,
      targetRole: targetRole || req.user.targetRole || 'Software Engineer',
      targetCompany: targetCompany || (req.user.targetCompanies?.[0] ?? ''),
    });

    // 4. Persist analysis to MongoDB (without storing original binary file)
    const savedRecord = await ResumeAnalysis.create({
      userId: req.user.id,
      targetRole: targetRole || req.user.targetRole || 'Software Engineer',
      targetCompany: targetCompany || '',
      extractedText: normalizedText,
      originalFileName,
      entities,
      atsScore: analysisResult.atsScore,
      scoringBreakdown: analysisResult.scoringBreakdown,
      deterministicMetrics: analysisResult.deterministicMetrics,
      strengths: analysisResult.strengths,
      gaps: analysisResult.gaps,
      suggestions: analysisResult.suggestions,
      missingKeywords: analysisResult.missingKeywords,
      retrievedSources: analysisResult.retrievedSources,
    });

    // Update user target preference if empty
    if (targetRole && !req.user.targetRole) {
      await User.findByIdAndUpdate(req.user.id, { targetRole });
    }

    res.status(201).json({
      success: true,
      data: savedRecord,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/resume/history
 * Returns the history of resume analyses for the logged-in user.
 */
export async function getResumeHistory(req, res, next) {
  try {
    const history = await ResumeAnalysis.find({ userId: req.user.id })
      .select('_id originalFileName targetRole targetCompany atsScore scoringBreakdown deterministicMetrics createdAt')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: history,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/resume/:id
 * Retrieve a single resume analysis with full details.
 */
export async function getResumeById(req, res, next) {
  try {
    const record = await ResumeAnalysis.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!record) {
      throw new AppError('Resume analysis record not found.', 404, 'NOT_FOUND');
    }

    res.json({
      success: true,
      data: record,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/resume/:id
 * Delete a past resume analysis.
 */
export async function deleteResume(req, res, next) {
  try {
    const record = await ResumeAnalysis.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!record) {
      throw new AppError('Resume analysis record not found.', 404, 'NOT_FOUND');
    }

    res.json({
      success: true,
      data: { message: 'Resume analysis record deleted successfully.' },
    });
  } catch (err) {
    next(err);
  }
}
