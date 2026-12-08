import { AI_EXTRACTION_INSTRUCTIONS, buildAiUserPrompt } from '../extraction/prompt';
import { AI_METADATA_JSON_SCHEMA } from '../extraction/schema';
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

const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const OPENAI_MODEL = 'gpt-6-luna';

function outputText(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) return '';
  const root = payload as Record<string, unknown>;
  if (typeof root.output_text === 'string') return root.output_text;

  if (!Array.isArray(root.output)) return '';
  const chunks: string[] = [];
  for (const item of root.output) {
    if (typeof item !== 'object' || item === null) continue;
    const content = (item as Record<string, unknown>).content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (typeof block !== 'object' || block === null) continue;
      const blockRecord = block as Record<string, unknown>;
      if (blockRecord.type === 'output_text' && typeof blockRecord.text === 'string') {
        chunks.push(blockRecord.text);
      }
    }
  }
  return chunks.join('\n');
}

export function createOpenAiProvider(options: AiProviderOptions): AiProviderClient {
  return {
    async extractMetadata(context: AiExtractionContext) {
      const { controller, clear } = createAbortController(options.timeoutMs);
      try {
        const response = await getFetch(options)(OPENAI_RESPONSES_URL, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: OPENAI_MODEL,
            instructions: AI_EXTRACTION_INSTRUCTIONS,
            input: buildAiUserPrompt(context),
            max_output_tokens: 1_200,
            store: false,
            text: {
              format: {
                type: 'json_schema',
                name: 'bibitnow_citation_metadata',
                strict: true,
                schema: AI_METADATA_JSON_SCHEMA,
              },
            },
          }),
        });

        if (!response.ok) {
          throw requestError('OpenAI', response, await readErrorMessage(response));
        }

        const payload: unknown = await response.json();
        const text = outputText(payload);
        if (!text) throw new Error('OpenAI returned no structured metadata.');
        return parseModelJson(text);
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') throw timeoutError('OpenAI');
        if (error instanceof TypeError) throw networkError('OpenAI');
        throw error;
      } finally {
        clear();
      }
    },
  };
}

export const OPENAI_DEFAULT_MODEL = OPENAI_MODEL;
