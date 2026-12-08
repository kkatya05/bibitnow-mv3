import type { AiProvider } from '../core/settings';
import type { CitationType, Metadata } from '../core/types';

export type AiMetadataField =
  | 'title'
  | 'authors'
  | 'year'
  | 'journal'
  | 'booktitle'
  | 'volume'
  | 'issue'
  | 'pages'
  | 'publisher'
  | 'doi'
  | 'type';

/** Compact, page-derived context sent only when AI fallback is explicitly enabled. */
export interface AiExtractionContext {
  pageTitle: string;
  pageUrl: string;
  pageText: string;
  extracted: Metadata;
}

/** Nullable model response. Null means the value could not be established confidently. */
export interface AiMetadataCandidate {
  title: string | null;
  authors: string[] | null;
  year: number | null;
  journal: string | null;
  booktitle: string | null;
  volume: string | null;
  issue: string | null;
  pages: string | null;
  publisher: string | null;
  doi: string | null;
  type: CitationType | null;
  /** Fields inferred from a high-confidence exact bibliographic match, not copied from page text. */
  inferredFields?: AiMetadataField[];
}

export interface AiProviderOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface AiProviderClient {
  extractMetadata(context: AiExtractionContext): Promise<AiMetadataCandidate>;
}

export interface AiFallbackResult {
  provider: AiProvider;
  metadata: Metadata;
  filledFields: Array<keyof Metadata>;
  warnings: string[];
}

export interface AiFallbackOptions extends AiProviderOptions {
  provider: AiProvider;
}
