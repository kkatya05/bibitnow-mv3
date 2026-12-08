import { API_KEY_STORAGE_KEY, readSettings } from '../core/settings';
import type { Metadata } from '../core/types';
import { AiFallbackError, requestMetadataFromAi } from './ai-client';
import { cleanPageText } from './page-text';

export const MINIMUM_METADATA_SCORE = 4;

export type AiFallbackResult =
  | { status: 'not-needed' | 'disabled' | 'missing-key' | 'permission-required'; metadata: Metadata; addedFields: string[] }
  | { status: 'used'; metadata: Metadata; addedFields: string[] }
  | { status: 'failed'; metadata: Metadata; addedFields: string[]; error: string };

function hasValue(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null;
}

/** Count meaningful fields used to decide whether conventional extraction is sufficient. */
export function metadataQualityScore(metadata: Metadata): number {
  return [
    hasValue(metadata.title),
    hasValue(metadata.authors),
    hasValue(metadata.year),
    hasValue(metadata.journal) || hasValue(metadata.booktitle),
    hasValue(metadata.doi),
    hasValue(metadata.pages),
    hasValue(metadata.volume),
    hasValue(metadata.publisher),
  ].filter(Boolean).length;
}

/** Fill only absent values; never replace page-derived fields with model output. */
export function mergeMissingMetadata(
  current: Metadata,
  ai: Metadata,
): { metadata: Metadata; addedFields: string[] } {
  const merged: Metadata = { ...current, authors: [...current.authors] };
  const addedFields: string[] = [];

  const fill = <K extends keyof Metadata>(field: K): void => {
    const currentValue = merged[field];
    const aiValue = ai[field];
    const empty =
      currentValue === undefined ||
      currentValue === null ||
      (typeof currentValue === 'string' && currentValue.trim() === '') ||
      (Array.isArray(currentValue) && currentValue.length === 0);
    const available =
      aiValue !== undefined &&
      aiValue !== null &&
      !(typeof aiValue === 'string' && aiValue.trim() === '') &&
      !(Array.isArray(aiValue) && aiValue.length === 0);

    if (empty && available) {
      // Metadata's field types are preserved by the validated AI object.
      (merged as Record<keyof Metadata, unknown>)[field] = aiValue;
      addedFields.push(String(field));
    }
  };

  (['title', 'authors', 'year', 'journal', 'booktitle', 'volume', 'issue', 'pages', 'publisher', 'doi', 'url', 'type'] as const)
    .forEach(fill);

  return { metadata: merged, addedFields };
}

function providerOrigin(provider: 'openai' | 'anthropic'): string {
  return provider === 'openai'
    ? 'https://api.openai.com/*'
    : 'https://api.anthropic.com/*';
}

/**
 * Run the AI parser only when normal extraction has fewer than four useful
 * bibliography fields and the user has enabled AI plus its host permission.
 */
export async function extractWithAiFallback(
  extracted: Metadata,
  pageHtml: string,
): Promise<AiFallbackResult> {
  const base = { metadata: extracted, addedFields: [] as string[] };

  if (metadataQualityScore(extracted) >= MINIMUM_METADATA_SCORE) {
    return { status: 'not-needed', ...base };
  }

  let settings;
  try {
    settings = await readSettings();
  } catch {
    return { status: 'failed', ...base, error: 'Could not read AI preferences.' };
  }

  if (!settings.aiEnabled) return { status: 'disabled', ...base };

  let hasPermission = false;
  try {
    hasPermission = await chrome.permissions.contains({
      origins: [providerOrigin(settings.aiProvider)],
    });
  } catch {
    return { status: 'permission-required', ...base };
  }
  if (!hasPermission) return { status: 'permission-required', ...base };

  let apiKey: string | undefined;
  try {
    const stored = await chrome.storage.local.get(API_KEY_STORAGE_KEY);
    const value: unknown = stored[API_KEY_STORAGE_KEY];
    apiKey = typeof value === 'string' && value.trim() ? value.trim() : undefined;
  } catch {
    return { status: 'failed', ...base, error: 'Could not read the saved AI API key.' };
  }
  if (!apiKey) return { status: 'missing-key', ...base };

  try {
    const pageText = cleanPageText(pageHtml);
    if (!pageText) {
      return { status: 'failed', ...base, error: 'No readable page text was found.' };
    }

    const aiMetadata = await requestMetadataFromAi({
      provider: settings.aiProvider,
      apiKey,
      pageText,
    });
    return { status: 'used', ...mergeMissingMetadata(extracted, aiMetadata) };
  } catch (error) {
    return {
      status: 'failed',
      ...base,
      error: error instanceof AiFallbackError ? error.message : 'AI fallback failed.',
    };
  }
}
