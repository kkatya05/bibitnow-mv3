import type { Metadata } from '../core/types';
import { buildAiExtractionContext } from './extraction/context';
import { mergeAiMetadata } from './merge';
import { createAiProvider } from './providers';
import type { AiExtractionContext, AiFallbackOptions, AiFallbackResult } from './types';

/**
 * AI Fallback checks each bibliographic field, including optional venue and
 * publication details. This matters for arXiv, where title/authors/year are
 * usually present but proceedings, volume and page data may be absent.
 */
export function getAiFallbackMissingTargets(metadata: Metadata): string[] {
  const missing: string[] = [];

  if (!metadata.title.trim()) missing.push('title');
  if (metadata.authors.length === 0) missing.push('authors');
  if (metadata.year === undefined) missing.push('publication year');
  if (!metadata.doi?.trim()) missing.push('DOI');

  if (!metadata.journal?.trim() && !metadata.booktitle?.trim()) {
    missing.push('journal/conference proceedings');
  }
  if (!metadata.volume?.trim()) missing.push('volume');
  if (!metadata.issue?.trim()) missing.push('issue');
  if (!metadata.pages?.trim()) missing.push('pages');
  if (!metadata.publisher?.trim()) missing.push('publisher');
  if (!metadata.type || metadata.type === 'misc') missing.push('publication type');

  return missing;
}

/**
 * Run the optional AI fallback after deterministic extraction (and optionally
 * Crossref). It runs whenever one or more requested bibliographic fields are absent.
 * The function never sends HTML as-is and merges only empty fields.
 */
export async function runAiFallback(
  input: {
    html: string;
    pageTitle: string;
    pageUrl: string;
    metadata: Metadata;
  },
  options: AiFallbackOptions,
): Promise<AiFallbackResult> {
  if (!options.apiKey.trim()) throw new Error('No AI API key is saved. Add a key in Settings.');
  const missingTargets = getAiFallbackMissingTargets(input.metadata);
  if (missingTargets.length === 0) {
    return {
      provider: options.provider,
      metadata: input.metadata,
      filledFields: [],
      warnings: ['AI fallback was not needed because the bibliographic fields are already present.'],
    };
  }

  const context = buildAiExtractionContext(input);
  if (context.pageText.length < 40) {
    return {
      provider: options.provider,
      metadata: input.metadata,
      filledFields: [],
      warnings: ['AI fallback skipped because the page did not contain enough readable text.'],
    };
  }

  const provider = createAiProvider(options.provider, options);
  const candidate = await provider.extractMetadata(context);
  const merged = mergeAiMetadata(input.metadata, candidate);

  return {
    provider: options.provider,
    ...merged,
  };
}


/**
 * Verify the selected provider and API key without transmitting page content.
 * This deliberately performs a small real API request, even when AI fallback
 * is disabled or the current page already has complete citation metadata.
 */
export async function testAiProviderConnection(
  options: AiFallbackOptions,
): Promise<void> {
  if (!options.apiKey.trim()) {
    throw new Error('No AI API key is saved. Add a key in Settings.');
  }

  const provider = createAiProvider(options.provider, options);
  const testContext: AiExtractionContext = {
    pageTitle: 'BibItNow! provider connection test',
    pageUrl: 'https://bibitnow.invalid/connection-test',
    pageText: [
      'This is a provider connectivity test only.',
      'No article text, browser page content, or personal data is included.',
    ].join(' '),
    extracted: {
      title: '',
      authors: [],
      url: 'https://bibitnow.invalid/connection-test',
      type: 'misc',
    },
  };

  // Successful parsing of a valid response proves endpoint, key and model access.
  await provider.extractMetadata(testContext);
}
