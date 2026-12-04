/**
 * company.controller.js — Controller for Company-wise interview preparation pack.
 */

import { z } from 'zod';
import {
  getAvailableCompanies,
  generateCompanyPrep,
} from '../services/company/companyPrepService.js';
import { AppError } from '../middleware/errorHandler.js';

export const companyPrepRequestSchema = z.object({
  company: z.string().min(1, 'Company name is required').trim(),
  role: z.string().optional().default('Software Engineer'),
  level: z.string().optional().default('campus'),
});

/**
 * GET /api/v1/company/list
 * Returns list of companies with chunk counts and available roles.
 */
export async function getCompanyListHandler(_req, res, next) {
  try {
    const list = await getAvailableCompanies();
    res.json({
      success: true,
      data: list,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/company/prep
 * Generates or returns cached 24h company preparation pack.
 */
export async function getCompanyPrepHandler(req, res, next) {
  try {
    const { company, role, level } = companyPrepRequestSchema.parse(req.body);
    const data = await generateCompanyPrep({ company, role, level });

    res.json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}
