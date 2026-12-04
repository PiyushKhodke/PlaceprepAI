/**
 * chat.api.js — Chat API client for REST endpoints and Server-Sent Events streaming.
 */

import { api } from './api';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1';

/**
 * Fetch all chat sessions for the current user.
 */
export async function getSessions() {
  const res = await api.get('/chat/sessions');
  return res.data.data;
}

/**
 * Create a new chat session.
 * @param {{ title?: string, module?: string }} data
 */
export async function createSession(data = {}) {
  const res = await api.post('/chat/sessions', data);
  return res.data.data;
}

/**
 * Get details and full history of a chat session.
 * @param {string} id
 */
export async function getSession(id) {
  const res = await api.get(`/chat/sessions/${id}`);
  return res.data.data;
}

/**
 * Delete a chat session.
 * @param {string} id
 */
export async function deleteSession(id) {
  const res = await api.delete(`/chat/sessions/${id}`);
  return res.data.data;
}

/**
 * Send a non-streaming chat message.
 * @param {string} sessionId
 * @param {string} message
 */
export async function sendMessage(sessionId, message) {
  const res = await api.post(`/chat/sessions/${sessionId}/message`, { message });
  return res.data.data;
}

/**
 * Stream a chat message response via Server-Sent Events.
 *
 * @param {string} sessionId
 * @param {string} message
 * @param {object} callbacks
 * @param {(token: string) => void} callbacks.onToken
 * @param {(metadata: { citations: Array, timings: object, messageId: string, sessionId: string }) => void} callbacks.onDone
 * @param {(err: Error) => void} callbacks.onError
 * @param {AbortSignal} [signal]
 */
export async function streamChatMessage(sessionId, message, { onToken, onDone, onError, signal }) {
  try {
    const response = await fetch(`${BASE_URL}/chat/sessions/${sessionId}/stream`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message }),
      signal,
    });

    if (!response.ok) {
      let errMsg = `Server error (${response.status})`;
      try {
        const errorJson = await response.json();
        errMsg = errorJson.error?.message || errorJson.message || errMsg;
      } catch {
        // Fall back to status text
      }
      throw new Error(errMsg);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      // Keep last incomplete line in buffer
      buffer = lines.pop() ?? '';

      let currentEvent = 'message';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) {
          // Keep-alive or empty line
          continue;
        }

        if (trimmed.startsWith('event:')) {
          currentEvent = trimmed.replace('event:', '').trim();
          continue;
        }

        if (trimmed.startsWith('data:')) {
          const rawData = trimmed.replace('data:', '').trim();
          try {
            const parsed = JSON.parse(rawData);

            if (currentEvent === 'token') {
              if (parsed.token) onToken(parsed.token);
            } else if (currentEvent === 'done') {
              onDone(parsed);
            } else if (currentEvent === 'error') {
              onError(new Error(parsed.message || 'Streaming failed'));
            }
          } catch {
            // Non-JSON data line
          }
        }
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      return;
    }
    onError(err);
  }
}

/**
 * Generate MCQs dynamically from the chat context or given topic.
 * @param {string} sessionId
 * @param {string} [topic]
 */
export async function generateQuiz(sessionId, topic = '') {
  const res = await api.post(`/chat/sessions/${sessionId}/quiz/generate`, { topic });
  return res.data.data;
}

/**
 * Submit quiz answers for scoring and adaptive weak topic updates.
 * @param {{ topic: string, questions: Array }} data
 */
export async function submitQuiz(data) {
  const res = await api.post('/chat/quiz/submit', data);
  return res.data.data;
}

/**
 * Submit thumbs up/down feedback on an assistant message.
 * @param {{ messageId: string, sessionId?: string, rating: 1 | -1, comment?: string, chunkIds?: string[] }} data
 */
export async function submitFeedback(data) {
  const res = await api.post('/chat/feedback', data);
  return res.data.data;
}
