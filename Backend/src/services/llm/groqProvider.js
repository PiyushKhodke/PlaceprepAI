/**
 * groqProvider.js — Groq LLM provider (Llama 3 via Groq API).
 *
 * Implements the shared provider interface:
 *   generate({ system, messages, temperature, json }) → string
 *   stream({ system, messages, temperature })         → AsyncGenerator<string>
 *
 * Retry logic: exponential backoff on 429/5xx, up to MAX_RETRIES attempts.
 */

import Groq from 'groq-sdk';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

const client = new Groq({ apiKey: env.GROQ_API_KEY });

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 500;
const REQUEST_TIMEOUT_MS = 30_000;

/** Sleep helper */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Build the messages array for Groq (system + user/assistant history).
 * @param {string} system
 * @param {Array<{role: string, content: string}>} messages
 */
function buildMessages(system, messages) {
  return [{ role: 'system', content: system }, ...messages];
}

/**
 * Determine if an error is retryable (rate limit or server error).
 */
function isRetryable(err) {
  const status = err?.status ?? err?.statusCode ?? 0;
  return status === 429 || (status >= 500 && status < 600);
}

/**
 * Generate a complete response (non-streaming).
 * @param {object} params
 * @param {string} params.system
 * @param {Array}  params.messages
 * @param {number} [params.temperature=0.3]
 * @param {boolean}[params.json=false]  Request JSON output
 * @returns {Promise<string>}
 */
export async function generate({ system, messages, temperature = 0.3, json = false }) {
  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    try {
      const params = {
        model: env.GROQ_MODEL,
        messages: buildMessages(system, messages),
        temperature,
        max_tokens: 2048,
      };

      if (json) {
        params.response_format = { type: 'json_object' };
        // Groq requires explicit JSON instruction in the last user message
        if (params.messages.at(-1)?.role !== 'system') {
          // Append a JSON reminder only if it's not already there
          const last = params.messages.at(-1);
          if (last && !last.content.includes('JSON')) {
            params.messages = [
              ...params.messages.slice(0, -1),
              { ...last, content: last.content + '\n\nRespond with valid JSON only.' },
            ];
          }
        }
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const completion = await client.chat.completions.create(params, {
          signal: controller.signal,
        });
        return completion.choices[0]?.message?.content ?? '';
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES || !isRetryable(err)) {
        logger.error(`[Groq] generate failed after ${attempt} attempt(s): ${err.message}`);
        throw err;
      }
      const delay = BASE_DELAY_MS * 2 ** (attempt - 1);
      logger.warn(`[Groq] Retryable error (${err.status}), retrying in ${delay}ms…`);
      await sleep(delay);
    }
  }
}

/**
 * Stream tokens as an async generator.
 * @param {object} params
 * @param {string} params.system
 * @param {Array}  params.messages
 * @param {number} [params.temperature=0.3]
 * @yields {string} token text chunks
 */
export async function* stream({ system, messages, temperature = 0.3 }) {
  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    try {
      const streamResponse = await client.chat.completions.create({
        model: env.GROQ_MODEL,
        messages: buildMessages(system, messages),
        temperature,
        max_tokens: 2048,
        stream: true,
      });

      for await (const chunk of streamResponse) {
        const token = chunk.choices[0]?.delta?.content;
        if (token) yield token;
      }
      return; // Stream completed
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES || !isRetryable(err)) {
        logger.error(`[Groq] stream failed after ${attempt} attempt(s): ${err.message}`);
        throw err;
      }
      const delay = BASE_DELAY_MS * 2 ** (attempt - 1);
      logger.warn(`[Groq] Stream retryable error, retrying in ${delay}ms…`);
      await sleep(delay);
    }
  }
}
