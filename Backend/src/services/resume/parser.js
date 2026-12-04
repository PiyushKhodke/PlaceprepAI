/**
 * parser.js — Extracts and normalizes text from PDF and DOCX files.
 *
 * Uses:
 *   - pdf-parse for PDF
 *   - mammoth for DOCX
 *
 * Enforces:
 *   - Scanned / empty PDF detection (rejects with clear friendly error)
 *   - Section segmentation with heading heuristics
 */

import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { AppError } from '../../middleware/errorHandler.js';
import { logger } from '../../utils/logger.js';

const MIN_EXTRACTABLE_TEXT_LENGTH = 50;

/**
 * Common resume section heading regular expressions.
 */
const SECTION_PATTERNS = {
  education: /^(?:education|academic\s+background|academics|qualifications)/i,
  skills: /^(?:technical\s+skills|skills\s*(?:&|and)\s*abilities|core\s+competencies|technologies|skills)/i,
  projects: /^(?:projects|academic\s+projects|personal\s+projects|key\s+projects)/i,
  experience: /^(?:work\s+experience|professional\s+experience|internships|experience|employment\s+history)/i,
  achievements: /^(?:achievements|awards\s*(?:&|and)\s*honors|certifications|extracurricular\s+activities)/i,
};

/**
 * Clean and normalize text:
 *  - Convert CRLF to LF
 *  - Collapse consecutive whitespace
 *  - Normalize bullet symbols
 *  - Remove non-printable control characters
 *
 * @param {string} text
 * @returns {string}
 */
export function normalizeText(text) {
  if (!text) return '';

  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '• ') // Normalize bullet characters
    .replace(/[\t ]+/g, ' ')                             // Normalize spaces
    .replace(/\n{3,}/g, '\n\n')                           // Limit consecutive newlines
    .trim();
}

/**
 * Segment normalized resume text into recognized standard sections.
 *
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function segmentSections(text) {
  const lines = text.split('\n');
  const sections = {
    contact: '',
    education: '',
    skills: '',
    projects: '',
    experience: '',
    achievements: '',
    other: '',
  };

  let currentSection = 'contact';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Test if line looks like a section heading (short, matching heading patterns)
    if (line.length < 45 && !line.includes('.')) {
      let matched = false;
      for (const [key, regex] of Object.entries(SECTION_PATTERNS)) {
        if (regex.test(line)) {
          currentSection = key;
          matched = true;
          break;
        }
      }
      if (matched) continue;
    }

    sections[currentSection] = sections[currentSection]
      ? `${sections[currentSection]}\n${line}`
      : line;
  }

  return sections;
}

/**
 * Parse an uploaded buffer based on its MIME type or extension.
 *
 * @param {Buffer} buffer
 * @param {string} mimeType
 * @param {string} originalName
 * @returns {Promise<{ rawText: string, normalizedText: string, sections: Record<string, string> }>}
 */
export async function parseResume(buffer, mimeType, originalName = '') {
  if (!buffer || buffer.length === 0) {
    throw new AppError('The uploaded file is empty.', 400, 'EMPTY_FILE');
  }

  let rawText = '';
  const lowerName = originalName.toLowerCase();

  try {
    if (mimeType === 'application/pdf' || lowerName.endsWith('.pdf')) {
      const parsed = await pdfParse(buffer);
      rawText = parsed.text || '';
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType === 'application/msword' ||
      lowerName.endsWith('.docx')
    ) {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value || '';
    } else if (mimeType === 'text/plain' || lowerName.endsWith('.txt')) {
      rawText = buffer.toString('utf-8');
    } else {
      throw new AppError(
        'Unsupported file format. Please upload a PDF (.pdf) or Word document (.docx).',
        400,
        'UNSUPPORTED_FORMAT'
      );
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error(`[Resume Parser] Extraction failed for "${originalName}": ${err.message}`);
    throw new AppError(
      'Failed to parse resume document. The file may be password protected or corrupted.',
      400,
      'PARSE_ERROR'
    );
  }

  const normalizedText = normalizeText(rawText);

  // Scanned or non-extractable text check
  if (normalizedText.length < MIN_EXTRACTABLE_TEXT_LENGTH) {
    throw new AppError(
      'No extractable text found in resume. Ensure the PDF is not an image-only scan and contains selectable text.',
      400,
      'NO_EXTRACTABLE_TEXT'
    );
  }

  const sections = segmentSections(normalizedText);

  logger.info(`[Resume Parser] Successfully parsed "${originalName}" (${normalizedText.length} chars)`);

  return {
    rawText,
    normalizedText,
    sections,
  };
}
