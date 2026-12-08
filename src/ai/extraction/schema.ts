
import type { CitationType } from '../../core/types';
import type { AiMetadataCandidate, AiMetadataField } from '../types';

const CITATION_TYPES: readonly CitationType[] = [
  'article',
  'inproceedings',
  'book',
  'misc',
];

const AI_METADATA_FIELDS: readonly AiMetadataField[] = [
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

const MAX_FIELD_LENGTH = 500;

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function cleanString(value: unknown, maxLength = MAX_FIELD_LENGTH): string | null {
  if (typeof value !== 'string') return null;

  const cleaned = Array.from(value, (character) => {
    const code = character.charCodeAt(0);

    const isDisallowedControl =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f);

    return isDisallowedControl ? ' ' : character;
  })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned ? cleaned.slice(0, maxLength) : null;
}

function cleanAuthors(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;

  const authors = value
    .slice(0, 100)
    .map((item) => cleanString(item, 180))
    .filter((item): item is string => item !== null);

  return authors.length ? [...new Set(authors)] : null;
}

function cleanYear(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value >= 1400 && value <= 2100 ? value : null;
}

function cleanInferredFields(value: unknown): AiMetadataField[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(
    (item): item is AiMetadataField =>
      typeof item === 'string' && AI_METADATA_FIELDS.includes(item as AiMetadataField),
  ))];
}

/** Validate and normalize untrusted JSON returned by a model. */
export function parseAiMetadataCandidate(value: unknown): AiMetadataCandidate {
  const record = asRecord(value);
  if (!record) throw new Error('AI returned an invalid metadata object.');

  const rawType = record.type;
  const type = typeof rawType === 'string' && CITATION_TYPES.includes(rawType as CitationType)
    ? (rawType as CitationType)
    : null;

  return {
    title: cleanString(record.title),
    authors: cleanAuthors(record.authors),
    year: cleanYear(record.year),
    journal: cleanString(record.journal, 300),
    booktitle: cleanString(record.booktitle, 300),
    volume: cleanString(record.volume, 80),
    issue: cleanString(record.issue, 80),
    pages: cleanString(record.pages, 100),
    publisher: cleanString(record.publisher, 300),
    doi: cleanString(record.doi, 200),
    type,
    inferredFields: cleanInferredFields(record.inferredFields),
  };
}

export const AI_METADATA_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: ['string', 'null'] },
    authors: {
      type: ['array', 'null'],
      items: { type: 'string' },
    },
    year: { type: ['integer', 'null'] },
    journal: { type: ['string', 'null'] },
    booktitle: { type: ['string', 'null'] },
    volume: { type: ['string', 'null'] },
    issue: { type: ['string', 'null'] },
    pages: { type: ['string', 'null'] },
    publisher: { type: ['string', 'null'] },
    doi: { type: ['string', 'null'] },
    type: {
      type: ['string', 'null'],
      enum: ['article', 'inproceedings', 'book', 'misc', null],
    },
    inferredFields: {
      type: 'array',
      items: { type: 'string', enum: [...AI_METADATA_FIELDS] },
    },
  },
  required: [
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
    'inferredFields',
  ],
} as const;
