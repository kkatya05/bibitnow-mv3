import { normalizeDoi } from '../core/crossref/client';
import type { Metadata } from '../core/types';
import type { AiMetadataCandidate, AiMetadataField } from './types';

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0);
}

/**
 * Merge AI output as a fallback only: any non-empty value from the normal
 * extractors or Crossref always wins and is never overwritten by the model.
 */
export function mergeAiMetadata(
  original: Metadata,
  candidate: AiMetadataCandidate,
): { metadata: Metadata; filledFields: Array<keyof Metadata>; warnings: string[] } {
  const metadata: Metadata = { ...original, authors: [...original.authors] };
  const filledFields: Array<keyof Metadata> = [];
  const warnings: string[] = [];

  const fields: AiMetadataField[] = [
    'title',
    'authors',
    'year',
    'journal',
    'booktitle',
    'volume',
    'issue',
    'pages',
    'publisher',
    'doi',
    'type',
  ];

  for (const field of fields) {
    const value = candidate[field];
    const current = metadata[field as keyof Metadata];
    const canRefineGenericType = field === 'type' && current === 'misc' && value !== 'misc';
    if (isEmpty(value) || (!isEmpty(current) && !canRefineGenericType)) continue;

    if (field === 'doi') {
      const normalized = normalizeDoi(value as string);
      if (!normalized) {
        if (value) warnings.push('AI returned a DOI that did not pass format validation.');
        continue;
      }
      metadata.doi = normalized;
      filledFields.push('doi');
      continue;
    }

    if (field === 'year') {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 1400 || value > 2100) {
        continue;
      }
      metadata.year = value;
      filledFields.push('year');
      continue;
    }

    if (field === 'authors') {
      if (!Array.isArray(value) || value.length === 0) continue;
      metadata.authors = [...value];
      filledFields.push('authors');
      continue;
    }

    if (field === 'type') {
      if (value === 'article' || value === 'inproceedings' || value === 'book' || value === 'misc') {
        metadata.type = value;
        filledFields.push('type');
      }
      continue;
    }

    if (typeof value === 'string' && value.trim()) {
      (metadata as unknown as Record<string, unknown>)[field] = value.trim();
      filledFields.push(field as keyof Metadata);
    }
  }

  const inferred = (candidate.inferredFields ?? []).filter((field) =>
    filledFields.includes(field),
  );
  if (inferred.length) {
    warnings.push(
      `AI recovered ${inferred.join(', ')} from a high-confidence bibliographic match rather than explicit page text; verify these fields before citing.`,
    );
  }

  return { metadata, filledFields, warnings };
}
