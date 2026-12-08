import type { CitationType, Metadata } from '../core/types';

const CITATION_TYPES: readonly CitationType[] = [
  'article',
  'inproceedings',
  'book',
  'misc',
];

const OPTIONAL_STRING_FIELDS = [
  'journal',
  'booktitle',
  'volume',
  'issue',
  'pages',
  'publisher',
  'doi',
  'url',
] as const;

const ALLOWED_FIELDS = new Set<string>([
  'title',
  'authors',
  'year',
  ...OPTIONAL_STRING_FIELDS,
  'type',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;

  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned.length > maxLength) return undefined;
  return cleaned;
}

function validHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export type MetadataValidationResult =
  | { ok: true; metadata: Metadata }
  | { ok: false; error: string };

/** Validate untrusted LLM output against the project's Metadata contract. */
export function validateMetadata(value: unknown): MetadataValidationResult {
  if (!isRecord(value)) {
    return { ok: false, error: 'AI response must be a JSON object.' };
  }

  if (Object.keys(value).some((key) => !ALLOWED_FIELDS.has(key))) {
    return { ok: false, error: 'AI metadata contains unsupported fields.' };
  }

  const title = cleanString(value.title, 500);
  if (!title) {
    return {
      ok: false,
      error: 'AI metadata requires a non-empty title (max 500 characters).',
    };
  }

  if (!Array.isArray(value.authors) || value.authors.length > 80) {
    return {
      ok: false,
      error: 'AI metadata authors must be an array of up to 80 names.',
    };
  }

  const authors: string[] = [];
  for (const author of value.authors) {
    const name = cleanString(author, 200);
    if (!name) {
      return { ok: false, error: 'AI metadata contains an invalid author name.' };
    }
    if (!authors.includes(name)) authors.push(name);
  }

  const metadata: Metadata = { title, authors };

  if (value.year !== undefined && value.year !== null) {
    if (
      !Number.isInteger(value.year) ||
      (value.year as number) < 1000 ||
      (value.year as number) > 2200
    ) {
      return {
        ok: false,
        error: 'AI metadata year must be an integer between 1000 and 2200.',
      };
    }
    metadata.year = value.year as number;
  }

  for (const field of OPTIONAL_STRING_FIELDS) {
    const raw = value[field];
    if (raw === undefined || raw === null || raw === '') continue;

    const maxLength = field === 'url' ? 2048 : field === 'doi' ? 300 : 500;
    const cleaned = cleanString(raw, maxLength);
    if (!cleaned) {
      return { ok: false, error: `AI metadata field "${field}" is invalid.` };
    }

    if (field === 'url' && !validHttpUrl(cleaned)) {
      return { ok: false, error: 'AI metadata URL must use http or https.' };
    }
    metadata[field] = cleaned;
  }

  if (value.type !== undefined && value.type !== null && value.type !== '') {
    if (
      typeof value.type !== 'string' ||
      !CITATION_TYPES.includes(value.type as CitationType)
    ) {
      return { ok: false, error: 'AI metadata contains an unsupported citation type.' };
    }
    metadata.type = value.type as CitationType;
  }

  return { ok: true, metadata };
}

/**
 * Strict JSON Schema shared by OpenAI Responses and Anthropic Messages APIs.
 * Optional Metadata fields are represented as nullable and all fields are
 * required because both providers' strict structured-output modes require it.
 */
export const METADATA_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    authors: { type: 'array', items: { type: 'string' } },
    year: { type: ['integer', 'null'] },
    journal: { type: ['string', 'null'] },
    booktitle: { type: ['string', 'null'] },
    volume: { type: ['string', 'null'] },
    issue: { type: ['string', 'null'] },
    pages: { type: ['string', 'null'] },
    publisher: { type: ['string', 'null'] },
    doi: { type: ['string', 'null'] },
    url: { type: ['string', 'null'] },
    type: {
      type: ['string', 'null'],
      enum: ['article', 'inproceedings', 'book', 'misc', null],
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
    'url',
    'type',
  ],
} as const;
