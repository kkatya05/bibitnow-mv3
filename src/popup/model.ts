import type { Metadata } from '../core/types';

export type PopupState =
  | { status: 'idle' }
  | { status: 'loading'; message: string }
  | { status: 'result'; metadata: Metadata; source: 'demo' | 'page' }
  | { status: 'error'; message: string };

export interface PageInfo {
  title: string;
  url: string;
}

/** Demonstrates the UI only; no claim that these values came from a real paper. */
export function makeDemoMetadata(): Metadata {
  return {
    title: 'Example research paper (demo data)',
    authors: ['Alex Morgan', 'Sam Lee'],
    year: 2024,
    journal: 'Example Journal',
    volume: '12',
    pages: '15–23',
    url: 'https://example.org/sample-paper',
    type: 'article',
  };
}

/** A page title and URL are not enough to generate a verified citation. */
export function metadataFromPageInfo(page: PageInfo): Metadata {
  return { title: page.title.trim(), authors: [], url: page.url };
}

export function metadataFields(metadata: Metadata): Array<{ label: string; value: string }> {
  return [
    { label: 'Title', value: metadata.title },
    { label: 'Authors', value: metadata.authors.join(', ') },
    { label: 'Year', value: metadata.year === undefined ? '' : String(metadata.year) },
    { label: 'Journal', value: metadata.journal ?? '' },
    { label: 'Book title', value: metadata.booktitle ?? '' },
    { label: 'Volume', value: metadata.volume ?? '' },
    { label: 'Issue', value: metadata.issue ?? '' },
    { label: 'Pages', value: metadata.pages ?? '' },
    { label: 'Publisher', value: metadata.publisher ?? '' },
    { label: 'DOI', value: metadata.doi ?? '' },
    { label: 'URL', value: metadata.url ?? '' },
    { label: 'Type', value: metadata.type ?? '' },
  ];
}
