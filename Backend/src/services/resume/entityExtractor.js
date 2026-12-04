/**
 * entityExtractor.js — Extracts structured entities (contact info, skills, education,
 * projects, experience, certifications) using regex + LLM JSON extraction with Zod validation.
 */

import { z } from 'zod';
import { generate } from '../llm/llmProvider.js';
import { logger } from '../../utils/logger.js';

/* ── Zod Entity Schema ────────────────────────────────────────────────────── */

export const EntitySchema = z.object({
  skills: z.array(z.string()).default([]),
  education: z
    .array(
      z.object({
        institution: z.string().default(''),
        degree: z.string().default(''),
        fieldOfStudy: z.string().optional().default(''),
        year: z.string().optional().default(''),
        grade: z.string().optional().default(''),
      })
    )
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string().default(''),
        techStack: z.array(z.string()).default([]),
        bullets: z.array(z.string()).default([]),
      })
    )
    .default([]),
  experience: z
    .array(
      z.object({
        company: z.string().default(''),
        role: z.string().default(''),
        duration: z.string().optional().default(''),
        bullets: z.array(z.string()).default([]),
      })
    )
    .default([]),
  certifications: z.array(z.string()).default([]),
});

/* ── Regex Contact Extractors ─────────────────────────────────────────────── */

export function extractContactInfo(text) {
  // Email regex
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].trim() : '';

  // Phone regex (supports international +91/US formats with spaces/hyphens/parentheses)
  const phoneMatch = text.match(/(?:\+\d{1,3}[-.\s]?)?(?:\(?\d{2,5}\)?[-.\s]?)?\d{3,5}[-.\s]?\d{4,5}/);
  const phone = phoneMatch ? phoneMatch[0].trim() : '';

  // Profile links (GitHub, LinkedIn, personal portfolios)
  const linkMatches = text.match(/(?:https?:\/\/[^\s]+|linkedin\.com\/in\/[^\s]+|github\.com\/[^\s]+)/gi) || [];
  const links = [...new Set(linkMatches.map((l) => l.trim().replace(/[.,;]$/, '')))];

  return { email, phone, links };
}

/* ── LLM Entity Extraction ────────────────────────────────────────────────── */

const EXTRACTION_SYSTEM_PROMPT = `You are a resume entity extraction parser.
Given a resume's text, extract the candidate's structured information into clean JSON.

Output strictly valid JSON with this exact schema:
{
  "skills": ["Python", "React", "Docker", ...],
  "education": [
    {
      "institution": "University / College Name",
      "degree": "B.Tech / B.E. / B.Sc / M.S.",
      "fieldOfStudy": "Computer Science",
      "year": "2021 - 2025",
      "grade": "8.8 CGPA"
    }
  ],
  "projects": [
    {
      "name": "Project Name",
      "techStack": ["Node.js", "MongoDB"],
      "bullets": ["Action verb driven bullet point", ...]
    }
  ],
  "experience": [
    {
      "company": "Company / Organization Name",
      "role": "Intern / Software Engineer",
      "duration": "May 2024 - July 2024",
      "bullets": ["Built X resulting in Y", ...]
    }
  ],
  "certifications": ["AWS Certified Cloud Practitioner", ...]
}

Follow these rules:
1. Extract ALL technical skills, libraries, frameworks, languages, and tools.
2. If any field is missing from the resume, return an empty array [].
3. Do not invent or hallucinate information not present in the resume text.
4. Output ONLY the JSON object. Do not wrap in markdown or add explanations.`;

/**
 * Extract structured resume entities using regex and an LLM call with retry.
 *
 * @param {string} resumeText
 * @returns {Promise<{
 *   contactInfo: { email: string, phone: string, links: string[] },
 *   skills: string[],
 *   education: Array,
 *   projects: Array,
 *   experience: Array,
 *   certifications: string[]
 * }>}
 */
export async function extractEntities(resumeText) {
  const contactInfo = extractContactInfo(resumeText);

  const truncatedText = resumeText.slice(0, 4500); // Fits within context window
  const userPrompt = `Extract all entities from this resume text:\n\n${truncatedText}`;

  let parsedEntities = {
    skills: [],
    education: [],
    projects: [],
    experience: [],
    certifications: [],
  };

  let attempts = 0;
  while (attempts < 2) {
    attempts++;
    try {
      const raw = await generate({
        system: EXTRACTION_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.1,
        json: true,
      });

      const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      parsedEntities = EntitySchema.parse(parsed);
      break;
    } catch (err) {
      logger.warn(`[EntityExtractor] Attempt ${attempts} failed: ${err.message}`);
      if (attempts >= 2) {
        logger.error('[EntityExtractor] Falling back to default empty entities.');
      }
    }
  }

  return {
    contactInfo,
    ...parsedEntities,
  };
}
