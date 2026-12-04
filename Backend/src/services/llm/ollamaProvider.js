/**
 * ollamaProvider.js — Ollama (local) provider.
 * Minimal working implementation behind the shared provider interface.
 * Ollama must be running locally at OLLAMA_BASE_URL (default: http://localhost:11434).
 */

import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

const MAX_RETRIES = 2;
const BASE_DELAY_MS = 300;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildPrompt(system, messages) {
  // Ollama /api/chat uses the same OpenAI-style messages format
  return [{ role: 'system', content: system }, ...messages];
}

export async function generate({ system, messages, temperature = 0.3, json = false }) {
  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    try {
      const res = await fetch(`${env.OLLAMA_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: env.OLLAMA_MODEL,
          messages: buildPrompt(system, messages),
          stream: false,
          options: { temperature },
          ...(json ? { format: 'json' } : {}),
        }),
        signal: AbortSignal.timeout(60_000), // Local models can be slow
      });

      if (!res.ok) {
        const err = new Error(`Ollama error: ${res.status}`);
        err.status = res.status;
        throw err;
      }

      const data = await res.json();
      return data.message?.content ?? '';
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES) {
        logger.error(`[Ollama] generate failed: ${err.message}`);
        throw err;
      }
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }
}

export async function* stream({ system, messages, temperature = 0.3 }) {
  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    try {
      const res = await fetch(`${env.OLLAMA_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: env.OLLAMA_MODEL,
          messages: buildPrompt(system, messages),
          stream: true,
          options: { temperature },
        }),
        signal: AbortSignal.timeout(120_000),
      });

      if (!res.ok) {
        const err = new Error(`Ollama stream error: ${res.status}`);
        err.status = res.status;
        throw err;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const lines = decoder.decode(value).split('\n').filter(Boolean);
        for (const line of lines) {
          try {
            const obj = JSON.parse(line);
            if (obj.message?.content) yield obj.message.content;
            if (obj.done) return;
          } catch {
            // skip unparseable lines
          }
        }
      }
      return;
    } catch (err) {
      attempt++;
      if (attempt >= MAX_RETRIES) {
        logger.error(`[Ollama] stream failed: ${err.message}`);
        throw err;
      }
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }
}
