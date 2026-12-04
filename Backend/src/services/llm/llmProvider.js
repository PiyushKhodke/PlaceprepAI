/**
 * llmProvider.js — Unified LLM provider dispatcher.
 *
 * Selects the active provider from LLM_PROVIDER env:
 *   'groq'   → groqProvider (default)
 *   'openai' → openaiProvider
 *   'ollama' → ollamaProvider
 *
 * Public API (all providers implement the same interface):
 *   generate({ system, messages, temperature, json }) → Promise<string>
 *   stream({ system, messages, temperature })         → AsyncGenerator<string>
 */

import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

/** Lazily-loaded provider module (avoid importing all at startup) */
let _provider = null;

async function loadProvider() {
  if (_provider) return _provider;

  switch (env.LLM_PROVIDER) {
    case 'openai':
      _provider = await import('./openaiProvider.js');
      break;
    case 'ollama':
      _provider = await import('./ollamaProvider.js');
      break;
    case 'groq':
    default:
      _provider = await import('./groqProvider.js');
      break;
  }

  logger.info(`[LLM] Provider loaded: ${env.LLM_PROVIDER}`);
  return _provider;
}

/**
 * Generate a complete LLM response.
 *
 * @param {object} params
 * @param {string}  params.system      System prompt
 * @param {Array<{role: string, content: string}>} params.messages  Conversation history
 * @param {number}  [params.temperature=0.3]
 * @param {boolean} [params.json=false]  Request structured JSON output
 * @returns {Promise<string>}
 */
export async function generate(params) {
  const provider = await loadProvider();
  return provider.generate(params);
}

/**
 * Stream response tokens as an async generator.
 *
 * @param {object} params
 * @param {string}  params.system
 * @param {Array}   params.messages
 * @param {number}  [params.temperature=0.3]
 * @yields {string} text token chunks
 */
export async function* stream(params) {
  const provider = await loadProvider();
  yield* provider.stream(params);
}
