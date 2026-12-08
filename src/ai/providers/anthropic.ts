import { AI_EXTRACTION_INSTRUCTIONS, buildAiUserPrompt } from '../extraction/prompt';
import type { AiExtractionContext, AiProviderClient, AiProviderOptions } from '../types';
import {
  createAbortController,
  getFetch,
  networkError,
  parseModelJson,
  readErrorMessage,
  requestError,
  timeoutError,
} from './shared';

const ANTHROPIC_MESSAGES_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_MODEL = 'claude-haiku-4-5-20251001';

function outputText(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) return '';
  const content = (payload as Record<string, unknown>).content;
  if (!Array.isArray(content)) return '';

  return content
    .filter((block): block is Record<string, unknown> =>
      typeof block === 'object' && block !== null &&
      (block as Record<string, unknown>).type === 'text',
    )
    .map((block) => block.text)
    .filter((text): text is string => typeof text === 'string')
    .join('\n');
}

export function createAnthropicProvider(options: AiProviderOptions): AiProviderClient {
  return {
    async extractMetadata(context: AiExtractionContext) {
      const { controller, clear } = createAbortController(options.timeoutMs);
      try {
        const response = await getFetch(options)(ANTHROPIC_MESSAGES_URL, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'x-api-key': options.apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: ANTHROPIC_MODEL,
            max_tokens: 1_200,
            system: AI_EXTRACTION_INSTRUCTIONS,
            messages: [
              {
                role: 'user',
                content: buildAiUserPrompt(context),
              },
            ],
          }),
        });

        if (!response.ok) {
          throw requestError('Anthropic', response, await readErrorMessage(response));
        }

        const payload: unknown = await response.json();
        const text = outputText(payload);
        if (!text) throw new Error('Anthropic returned no metadata text.');
        return parseModelJson(text);
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') throw timeoutError('Anthropic');
        if (error instanceof TypeError) throw networkError('Anthropic');
        throw error;
      } finally {
        clear();
      }
    },
  };
}

export const ANTHROPIC_DEFAULT_MODEL = ANTHROPIC_MODEL;
