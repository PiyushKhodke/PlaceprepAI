/**
 * personalization.js — Dynamic user context & soft RRF ranking boost service.
 *
 * Architecture & Mathematics:
 * 1. Compact User Context:
 *    Extracts the user's branch, graduation year, target companies, target role,
 *    and up to 3 highest-priority weak topics.
 *
 * 2. Soft Personalization RRF Boost Formula:
 *    Let RRF(c) be the baseline reciprocal rank fusion score of chunk c.
 *    Rather than hard-filtering (which risks zero results or bias), we apply a soft multiplicative boost:
 *
 *      Score_boosted(c) = Score_RRF(c) * (1 + delta_company(c) + delta_topic(c))
 *
 *    where:
 *      delta_company(c) = W_comp (default 0.25) if chunk c matches any user target company
 *      delta_topic(c)   = W_topic (default 0.20) if chunk c matches any user weak topic
 *
 *    If a chunk matches both, its score receives a combined boost:
 *      Score_boosted(c) = Score_RRF(c) * (1 + 0.25 + 0.20) = Score_RRF(c) * 1.45 (+45%)
 *
 *    This ensures that when chunks have comparable relevance, materials tailored to the student's
 *    target company and areas needing remediation bubble to the top of citations and prompt context.
 */

import { logger } from '../utils/logger.js';

/** Default configurable boost weights */
export const DEFAULT_PERSONALIZATION_WEIGHTS = {
  companyBoost: 0.25, // +25% score for matching target company
  topicBoost: 0.20,   // +20% score for matching weak topic
};

/**
 * Builds a compact, normalized user context object from a User document or session.
 * @param {object} user - User model or plain user profile object
 * @returns {object} compactUserContext
 */
export function buildUserContext(user) {
  if (!user) return null;

  const targetCompanies = Array.isArray(user.targetCompanies)
    ? user.targetCompanies.map((c) => String(c).trim()).filter(Boolean)
    : [];

  const weakTopics = Array.isArray(user.weakTopics)
    ? user.weakTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
    : [];

  return {
    userId: user._id || user.id,
    name: user.name || '',
    branch: user.branch || '',
    graduationYear: user.graduationYear || null,
    targetCompanies,
    targetRole: user.targetRole || '',
    weakTopics,
  };
}

/**
 * Checks whether a chunk matches a student's target companies.
 * @param {object} chunk
 * @param {string[]} targetCompanies
 * @returns {boolean}
 */
export function matchesCompany(chunk, targetCompanies = []) {
  if (!targetCompanies.length) return false;
  const chunkCompany = (chunk?.metadata?.company || '').toLowerCase().trim();
  if (!chunkCompany) return false;

  return targetCompanies.some((tc) => {
    const targetNorm = tc.toLowerCase().trim();
    return chunkCompany === targetNorm || chunkCompany.includes(targetNorm) || targetNorm.includes(chunkCompany);
  });
}

/**
 * Checks whether a chunk matches a student's weak topics.
 * @param {object} chunk
 * @param {string[]} weakTopics
 * @returns {boolean}
 */
export function matchesWeakTopic(chunk, weakTopics = []) {
  if (!weakTopics.length) return false;
  const chunkTopic = (chunk?.metadata?.topic || '').toLowerCase().trim();
  const chunkText = (chunk?.text || '').toLowerCase();

  return weakTopics.some((wt) => {
    const weakNorm = wt.toLowerCase().trim();
    if (!weakNorm) return false;
    return (
      (chunkTopic && (chunkTopic === weakNorm || chunkTopic.includes(weakNorm))) ||
      chunkText.includes(weakNorm)
    );
  });
}

/**
 * Softly boosts RRF scores for chunks matching target companies and weak topics.
 * Never removes any chunk. Re-sorts descending by boosted score.
 *
 * @param {Array<{chunk: object, rrf: number}>} rrfResults
 * @param {object} [userContext]
 * @param {object} [weights]
 * @returns {Array<{chunk: object, rrf: number, boostedRrf: number, boostFactors: string[]}>}
 */
export function applyPersonalizationBoost(
  rrfResults,
  userContext = null,
  weights = DEFAULT_PERSONALIZATION_WEIGHTS
) {
  if (!Array.isArray(rrfResults) || rrfResults.length === 0) return [];
  if (!userContext) return rrfResults;

  const { companyBoost = 0.25, topicBoost = 0.20 } = weights;

  const boosted = rrfResults.map((item) => {
    let multiplier = 1.0;
    const boostFactors = [];

    if (matchesCompany(item.chunk, userContext.targetCompanies)) {
      multiplier += companyBoost;
      boostFactors.push(`company (+${Math.round(companyBoost * 100)}%)`);
    }

    if (matchesWeakTopic(item.chunk, userContext.weakTopics)) {
      multiplier += topicBoost;
      boostFactors.push(`weakTopic (+${Math.round(topicBoost * 100)}%)`);
    }

    const boostedScore = item.rrf * multiplier;

    return {
      ...item,
      rrf: item.rrf,
      boostedRrf: boostedScore,
      boostFactors,
    };
  });

  // Re-rank according to boosted score
  boosted.sort((a, b) => (b.boostedRrf ?? b.rrf) - (a.boostedRrf ?? a.rrf));

  logger.debug(
    `[Personalization] Applied soft boost to ${boosted.length} items for user targets: [${
      userContext.targetCompanies?.join(', ') || 'none'
    }]`
  );

  return boosted;
}

/**
 * Formats a concise personalization instruction to be included in LLM prompts.
 * @param {object} userContext
 * @returns {string}
 */
export function getPersonalizationPromptLine(userContext) {
  if (!userContext) return '';

  const details = [];
  if (userContext.branch) details.push(`Branch: ${userContext.branch}`);
  if (userContext.targetRole) details.push(`Target Role: ${userContext.targetRole}`);
  if (userContext.targetCompanies?.length) {
    details.push(`Target Companies: ${userContext.targetCompanies.join(', ')}`);
  }
  if (userContext.weakTopics?.length) {
    details.push(`Focus / Weak Areas: ${userContext.weakTopics.join(', ')}`);
  }

  if (!details.length) return '';
  return `[Personalization Context: Student preparing for placement. ${details.join(' | ')}. Structure answers with examples and depth suited for this background.]\n`;
}
