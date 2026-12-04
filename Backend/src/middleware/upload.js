/**
 * upload.js — Multer middleware for file uploads.
 * Enforces size limit and MIME type whitelist.
 */

import multer from 'multer';
import { AppError } from './errorHandler.js';
import { env } from '../config/env.js';

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'application/json',
];

const storage = multer.memoryStorage(); // Keep in memory for processing

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        `Unsupported file type: ${file.mimetype}. Allowed: PDF, DOCX, TXT, MD, JSON`,
        415,
        'UNSUPPORTED_FILE_TYPE'
      ),
      false
    );
  }
};

export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.UPLOAD_MAX_SIZE_BYTES, // 5 MB default
    files: 1,
  },
});

/**
 * Single-file upload field named "file".
 * Converts multer errors into AppErrors for the centralized handler.
 */
export function uploadSingle(req, res, next) {
  uploadMiddleware.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError(
            `File too large. Maximum size is ${env.UPLOAD_MAX_SIZE_BYTES / 1024 / 1024} MB.`,
            413,
            'FILE_TOO_LARGE'
          )
        );
      }
      return next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
    }
    next(err);
  });
}
