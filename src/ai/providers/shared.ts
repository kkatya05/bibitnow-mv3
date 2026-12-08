import { parseAiMetadataCandidate } from '../extraction/schema';
import type { AiMetadataCandidate, AiProviderOptions } from '../types';

export const DEFAULT_AI_TIMEOUT_MS = 25_000;

export function createAbortController(timeoutMs = DEFAULT_AI_TIMEOUT_MS): {
  controller: AbortController;
  clear: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, clear: () => clearTimeout(timer) };
}

export async function readErrorMessage(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json();
    if (typeof payload !== 'object' || payload === null) return '';
    const root = payload as Record<string, unknown>;
    const error = root.error;
    if (typeof error === 'object' && error !== null) {
      const message = (error as Record<string, unknown>).message;
      if (typeof message === 'string') return message.slice(0, 300);
    }
    if (typeof error === 'string') return error.slice(0, 300);
    return '';
  } catch {
    return '';
  }
}

export function parseModelJson(text: string): AiMetadataCandidate {
  const cleaned = text.trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('AI returned a response that was not valid JSON.');
  }

  return parseAiMetadataCandidate(parsed);
}

export function timeoutError(providerName: string): Error {
  return new Error(`${providerName} request timed out. Check the connection and try again.`);
}

export function networkError(providerName: string): Error {
  return new Error(`${providerName} request failed. Check the network and provider API access.`);
}

export function requestError(
  providerName: string,
  response: Response,
  detail: string,
): Error {
  const statusText = `HTTP ${response.status}`;
  const extra = detail ? `: ${detail}` : '';
  if (response.status === 401 || response.status === 403) {
    return new Error(`${providerName} rejected the API key or access permissions (${statusText}).${extra}`);
  }
  if (response.status === 429) {
    return new Error(`${providerName} rate limit or quota reached (${statusText}).${extra}`);
  }
  return new Error(`${providerName} API request failed (${statusText}).${extra}`);
}

export function getFetch(options: AiProviderOptions): typeof fetch {
  return options.fetchImpl ?? fetch;
}
