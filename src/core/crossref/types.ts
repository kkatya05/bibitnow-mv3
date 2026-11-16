import type { CitationType, Metadata } from '../types';

export interface CrossrefAuthor {
  given?: string;
  family?: string;
  name?: string;
}

export interface CrossrefDate {
  'date-parts'?: number[][];
}

export interface CrossrefWork {
  DOI: string;
  title?: string[];
  author?: CrossrefAuthor[];
  'container-title'?: string[];
  volume?: string;
  issue?: string;
  page?: string;
  publisher?: string;
  type?: string;
  URL?: string;
  issued?: CrossrefDate;
  published?: CrossrefDate;
  'published-print'?: CrossrefDate;
  'published-online'?: CrossrefDate;
  created?: CrossrefDate;
}

export interface CrossrefApiResponse {
  status: string;
  message: CrossrefWork;
}

export type CrossrefErrorCode =
  | 'invalid_doi'
  | 'not_found'
  | 'timeout'
  | 'rate_limited'
  | 'server_error'
  | 'network_error'
  | 'invalid_response'
  | 'doi_mismatch';

export interface CrossrefError {
  code: CrossrefErrorCode;
  message: string;
  status?: number;
}

export type CrossrefResult =
  | { ok: true; work: CrossrefWork }
  | { ok: false; error: CrossrefError };

export interface EnrichmentReport {
  doiMatched: boolean;
  filled: string[];
  conflicts: Array<{ field: keyof Metadata; extracted: unknown; crossref: unknown }>;
}

export interface EnrichmentResult {
  metadata: Metadata;
  report: EnrichmentReport;
}