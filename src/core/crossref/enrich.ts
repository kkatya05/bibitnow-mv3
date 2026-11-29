import type { CitationType, Metadata } from '../types';
import { normalizeDoi } from './client';
import type { CrossrefError, CrossrefWork, EnrichmentReport, EnrichmentResult } from './types';

const TYPE_MAP: Record<
  string,
  { type: CitationType; containerField: 'journal' | 'booktitle' | null }
> = {
  'journal-article': { type: 'article', containerField: 'journal' },
  'proceedings-article': { type: 'inproceedings', containerField: 'booktitle' },
  'book-chapter': { type: 'inproceedings', containerField: 'booktitle' },
  book: { type: 'book', containerField: null },
  monograph: { type: 'book', containerField: null },
  'edited-book': { type: 'book', containerField: null },
  'reference-book': { type: 'book', containerField: null },
};

function mapType(work: CrossrefWork): { type: CitationType; containerField: 'journal' | 'booktitle' | null } {
  return TYPE_MAP[work.type ?? ''] ?? { type: 'misc', containerField: null };
}

function authorsOf(work: CrossrefWork): string[] {
  if (!work.author) return [];
  const names: string[] = [];
  for (const a of work.author) {
    const name = a.name?.trim() || [a.given, a.family].filter(Boolean).join(' ').trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

function yearOf(work: CrossrefWork): number | undefined {
  for (const key of ['published-print', 'published-online', 'published', 'issued', 'created'] as const) {
    const parts = work[key]?.['date-parts']?.[0];
    if (parts && typeof parts[0] === 'number') return parts[0];
  }
  return undefined;
}

function pagesOf(work: CrossrefWork): string | undefined {
  return work.page?.replace(/-/g, '–');
}

export function enrichMetadata(extracted: Metadata, work: CrossrefWork): EnrichmentResult {
  const metadata: Metadata = { ...extracted, authors: [...extracted.authors] };
  const filled: string[] = [];
  const conflicts: EnrichmentReport['conflicts'] = [];
  const typeInfo = mapType(work);

  const candidates: Array<{
    field: keyof Metadata;
    value: unknown;
    apply: (v: unknown) => void;
  }> = [];

  const title = work.title?.[0]?.trim();
  if (title) candidates.push({ field: 'title', value: title, apply: (v) => { metadata.title = v as string; } });

  const authors = authorsOf(work);
  if (authors.length) candidates.push({ field: 'authors', value: authors, apply: (v) => { metadata.authors = v as string[]; } });

  const year = yearOf(work);
  if (year !== undefined) candidates.push({ field: 'year', value: year, apply: (v) => { metadata.year = v as number; } });

  const container = work['container-title']?.[0]?.trim();
  if (container && typeInfo.containerField === 'journal') {
    candidates.push({ field: 'journal', value: container, apply: (v) => { metadata.journal = v as string; } });
  }
  if (container && typeInfo.containerField === 'booktitle') {
    candidates.push({ field: 'booktitle', value: container, apply: (v) => { metadata.booktitle = v as string; } });
  }

  const volume = work.volume?.trim();
  if (volume) candidates.push({ field: 'volume', value: volume, apply: (v) => { metadata.volume = v as string; } });

  const issue = work.issue?.trim();
  if (issue) candidates.push({ field: 'issue', value: issue, apply: (v) => { metadata.issue = v as string; } });

  const pages = pagesOf(work);
  if (pages) candidates.push({ field: 'pages', value: pages, apply: (v) => { metadata.pages = v as string; } });

  const publisher = work.publisher?.trim();
  if (publisher) candidates.push({ field: 'publisher', value: publisher, apply: (v) => { metadata.publisher = v as string; } });

  const doi = work.DOI;
  candidates.push({ field: 'doi', value: doi, apply: (v) => { metadata.doi = v as string; } });

  const url = work.URL?.trim() ?? `https://doi.org/${doi}`;
  candidates.push({ field: 'url', value: url, apply: (v) => { metadata.url = v as string; } });

  if (!metadata.type) {
    candidates.push({ field: 'type', value: typeInfo.type, apply: (v) => { metadata.type = v as CitationType; } });
  }

  for (const { field, value, apply } of candidates) {
    const current = metadata[field];
    const isEmpty =
      current === undefined ||
      current === null ||
      (typeof current === 'string' && current.trim() === '') ||
      (Array.isArray(current) && current.length === 0);

    if (isEmpty) {
      apply(value);
      filled.push(field);
    } else if (JSON.stringify(current) !== JSON.stringify(value)) {
      conflicts.push({ field, extracted: current, crossref: value });
    }
  }

  const extractedDoi = metadata.doi ? normalizeDoi(metadata.doi) : undefined;
  const crossrefDoi = normalizeDoi(doi);

  return {
    metadata,
    report: {
      doiMatched:
        extractedDoi !== undefined &&
        crossrefDoi !== undefined &&
        extractedDoi.toLowerCase() === crossrefDoi.toLowerCase(),
      filled,
      conflicts,
    },
  };
}

export type EnrichWithCrossrefResult =
  | ({ ok: true } & EnrichmentResult & { work: CrossrefWork })
  | { ok: false; error: CrossrefError };

export async function enrichWithCrossref(
  extracted: Metadata,
  doi: string,
  options?: import('./client').FetchCrossrefOptions,
): Promise<EnrichWithCrossrefResult> {
  const fetched = await import('./client').then((m) => m.fetchCrossrefWork(doi, options));
  if (!fetched.ok) return { ok: false, error: fetched.error };
  const enriched = enrichMetadata(extracted, fetched.work);
  return { ok: true, ...enriched, work: fetched.work };
}