import type { AiProvider } from '../../core/settings';
import type { AiProviderClient, AiProviderOptions } from '../types';
import { createAnthropicProvider } from './anthropic';
import { createOpenAiProvider } from './openai';

export function createAiProvider(
  provider: AiProvider,
  options: AiProviderOptions,
): AiProviderClient {
  return provider === 'anthropic'
    ? createAnthropicProvider(options)
    : createOpenAiProvider(options);
}
