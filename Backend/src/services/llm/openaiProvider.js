/**
 * openaiProvider.js — OpenAI provider (GPT-4o-mini default).
 * Minimal working implementation behind the shared provider interface.
 */

import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

const BASE_URL = 'https://api.openai.com/v1';
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 500;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isRetryable(status) {
  return status === 429 || (status >= 500 && status < 600);
}

async function fetchCompletion(payload, stream = false) {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ ...payload, stream }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const err = new Error(`OpenAI API error: ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return res;
}

export async function generate({ system, messages, temperature = 0.3, json = false }) {
  let attempt = 0;
  const payload = {
    model: env.OPENAI_MODEL,
    messages: [{ role: 'system', content: system }, ...messages],
    temperature,
    max_tokens: 2048,
    ...(json ? { response_format: { type: 'json_object' } } : {}),
  };

  while (attempt < MAX_RETRIES) {
    try {
      const res = await fetchCompletion(payload);
      const data = await res.json();
      return data.choices[0]?.message?.content ?? '';
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES || !isRetryable(err.status)) {
        logger.error(`[OpenAI] generate failed: ${err.message}`);
        throw err;
      }
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }
}

export async function* stream({ system, messages, temperature = 0.3 }) {
  let attempt = 0;
  const payload = {
    model: env.OPENAI_MODEL,
    messages: [{ role: 'system', content: system }, ...messages],
    temperature,
    max_tokens: 2048,
  };

  while (attempt < MAX_RETRIES) {
    try {
      const res = await fetchCompletion(payload, true);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const lines = decoder.decode(value).split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
          try {
            const json = JSON.parse(line.slice(6));
            const token = json.choices[0]?.delta?.content;
            if (token) yield token;
          } catch {
            // malformed SSE line — skip
          }
        }
      }
      return;
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES || !isRetryable(err.status)) {
        logger.error(`[OpenAI] stream failed: ${err.message}`);
        throw err;
      }
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }
}
