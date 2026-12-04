/**
 * kb.routes.js — Knowledge-base routes under /api/v1/kb
 * All routes require: authenticated (protect) + admin role (restrictTo('admin'))
 */

import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  uploadDocument,
  listDocuments,
  getDocument,
  deleteDocument,
  getDocumentChunks,
  reingestDocument,
  uploadMetaSchema,
} from '../controllers/kb.controller.js';

const router = Router();

// All KB routes are admin-only
router.use(protect, restrictTo('admin'));

/**
 * @route   POST /api/v1/kb/upload
 * @desc    Upload a document for ingestion (multipart/form-data)
 * @access  Admin
 */
router.post(
  '/upload',
  uploadSingle,                          // multer: puts file on req.file
  validate(uploadMetaSchema, 'body'),    // zod: validates req.body metadata
  uploadDocument
);

/**
 * @route   GET /api/v1/kb/documents
 * @desc    List all knowledge-base documents (paginated)
 * @access  Admin
 * @query   page, limit, sourceType, company, status
 */
router.get('/documents', listDocuments);

/**
 * @route   GET /api/v1/kb/documents/:id
 * @desc    Get a single document by ID
 * @access  Admin
 */
router.get('/documents/:id', getDocument);

/**
 * @route   GET /api/v1/kb/documents/:id/chunks
 * @desc    Get all chunks of a document for preview
 * @access  Admin
 */
router.get('/documents/:id/chunks', getDocumentChunks);

/**
 * @route   POST /api/v1/kb/documents/:id/reingest
 * @desc    Re-ingest and re-embed a document
 * @access  Admin
 */
router.post('/documents/:id/reingest', reingestDocument);

/**
 * @route   DELETE /api/v1/kb/documents/:id
 * @desc    Delete a document and all its chunks
 * @access  Admin
 */
router.delete('/documents/:id', deleteDocument);

export default router;
