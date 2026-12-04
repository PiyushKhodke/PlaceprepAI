/**
 * kb.controller.js — Knowledge-base management: upload, list, delete.
 *
 * Admin-only: all routes are protected by protect + restrictTo('admin').
 * File processing is kicked off asynchronously after the HTTP response
 * so the client doesn't wait for embedding (~seconds per doc).
 */

import { z } from 'zod';
import Document from '../models/Document.js';
import Chunk from '../models/Chunk.js';
import AdminAudit from '../models/AdminAudit.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';
import { ingestDocument } from '../services/rag/ingest.js';

/* ── Zod schemas ──────────────────────────────────────────────────────────── */

export const uploadMetaSchema = z.object({
  title: z.string().min(2).max(200).trim(),
  sourceType: z.enum([
    'aptitude',
    'interview_experience',
    'hr_questions',
    'resume_guide',
    'dsa',
    'cs_fundamentals',
  ]),
  company:  z.string().trim().max(100).optional().default(''),
  role:     z.string().trim().max(100).optional().default(''),
  topic:    z.string().trim().max(100).optional().default(''),
  year:     z.coerce.number().int().min(2000).max(2030).optional().nullable(),
});

/* ── Controllers ──────────────────────────────────────────────────────────── */

/**
 * POST /api/v1/kb/upload
 * Accepts multipart/form-data with field `file` + JSON metadata fields.
 * Returns immediately with the Document id; ingestion runs in background.
 */
export async function uploadDocument(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('No file uploaded. Use multipart/form-data with field "file".', 400, 'NO_FILE');
    }

    // Validate body metadata (multer puts text fields in req.body)
    const meta = uploadMetaSchema.parse(req.body);

    // Create Document record (status=pending)
    const doc = await Document.create({
      title: meta.title,
      sourceType: meta.sourceType,
      company: meta.company,
      role: meta.role,
      topic: meta.topic,
      year: meta.year ?? null,
      originalFileName: req.file.originalname,
      uploadedBy: req.user.id,
      status: 'pending',
    });

    await AdminAudit.create({
      adminId: req.user.id,
      action: 'UPLOAD_DOCUMENT',
      targetId: String(doc._id),
      ip: req.ip || '',
      details: { title: doc.title, sourceType: doc.sourceType, company: doc.company },
    }).catch((err) => logger.warn(`[Audit] Failed to log UPLOAD_DOCUMENT: ${err.message}`));

    // Fire-and-forget ingestion (does not block the response)
    setImmediate(async () => {
      try {
        await ingestDocument({
          documentId: doc._id,
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
          metadata: {
            company: meta.company,
            role: meta.role,
            topic: meta.topic,
            year: meta.year ?? null,
            sourceType: meta.sourceType,
            title: meta.title,
          },
        });
      } catch (err) {
        logger.error(`[KB] Background ingestion failed for doc ${doc._id}: ${err.message}`);
      }
    });

    return res.status(202).json({
      success: true,
      data: {
        documentId: doc._id,
        title: doc.title,
        status: doc.status,
        message: 'Document accepted for ingestion. Poll /api/v1/kb/documents/:id for status.',
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/kb/documents
 * Paginated list of documents. Filters: sourceType, company, status.
 * Query params: page, limit, sourceType, company, status
 */
export async function listDocuments(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page ?? '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit ?? '20', 10)));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.sourceType) filter.sourceType = req.query.sourceType;
    if (req.query.company)    filter.company    = req.query.company;
    if (req.query.status)     filter.status     = req.query.status;

    const [docs, total] = await Promise.all([
      Document.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('-__v')
        .lean(),
      Document.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        documents: docs,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/kb/documents/:id
 * Single document detail (includes chunk count).
 */
export async function getDocument(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id).lean();
    if (!doc) throw new AppError('Document not found.', 404, 'NOT_FOUND');

    return res.json({ success: true, data: { document: doc } });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/kb/documents/:id
 * Deletes the document AND all its chunks (cascade).
 */
export async function deleteDocument(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) throw new AppError('Document not found.', 404, 'NOT_FOUND');

    // Delete all chunks first, then the document
    const { deletedCount } = await Chunk.deleteMany({ documentId: doc._id });
    await Document.findByIdAndDelete(doc._id);

    await AdminAudit.create({
      adminId: req.user.id,
      action: 'DELETE_DOCUMENT',
      targetId: String(doc._id),
      ip: req.ip || '',
      details: { title: doc.title, deletedChunks: deletedCount },
    }).catch((err) => logger.warn(`[Audit] Failed to log DELETE_DOCUMENT: ${err.message}`));

    logger.info(`[KB] Deleted document ${doc._id} ("${doc.title}") + ${deletedCount} chunks`);

    return res.json({
      success: true,
      data: { message: `Document and ${deletedCount} chunks deleted.` },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/kb/documents/:id/chunks
 * Get all chunks for a document for preview.
 */
export async function getDocumentChunks(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) throw new AppError('Document not found.', 404, 'NOT_FOUND');

    const chunks = await Chunk.find({ documentId: doc._id })
      .sort({ chunkIndex: 1 })
      .select('text metadata chunkIndex flagged flagCount createdAt')
      .lean();

    return res.json({
      success: true,
      data: {
        document: {
          _id: doc._id,
          title: doc.title,
          chunkCount: chunks.length,
        },
        chunks,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/kb/documents/:id/reingest
 * Re-splits and re-embeds document chunks.
 */
export async function reingestDocument(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) throw new AppError('Document not found.', 404, 'NOT_FOUND');

    const existingChunks = await Chunk.find({ documentId: doc._id })
      .sort({ chunkIndex: 1 })
      .select('text')
      .lean();

    if (!existingChunks.length) {
      throw new AppError('No text available to re-ingest. Please re-upload the document.', 400);
    }

    const reconstructedText = existingChunks.map((c) => c.text).join('\n\n');
    const buffer = Buffer.from(reconstructedText, 'utf-8');

    const result = await ingestDocument({
      documentId: doc._id,
      buffer,
      mimeType: 'text/plain',
      metadata: {
        company: doc.company,
        role: doc.role,
        topic: doc.topic,
        year: doc.year,
        sourceType: doc.sourceType,
        title: doc.title,
      },
    });

    await AdminAudit.create({
      adminId: req.user.id,
      action: 'REINGEST_DOCUMENT',
      targetId: String(doc._id),
      ip: req.ip || '',
      details: { title: doc.title, chunksCreated: result.chunksCreated },
    }).catch((err) => logger.warn(`[Audit] Failed to log REINGEST_DOCUMENT: ${err.message}`));

    return res.json({
      success: true,
      data: {
        documentId: doc._id,
        chunksCreated: result.chunksCreated,
        durationMs: result.durationMs,
        message: 'Document successfully re-ingested and re-indexed.',
      },
    });
  } catch (err) {
    next(err);
  }
}
