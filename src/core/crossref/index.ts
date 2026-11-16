export { fetchCrossrefWork, normalizeDoi, type FetchCrossrefOptions } from './client';
export { enrichMetadata, enrichWithCrossref, type EnrichWithCrossrefResult } from './enrich';
export type {
  CrossrefApiResponse,
  CrossrefAuthor,
  CrossrefDate,
  CrossrefError,
  CrossrefErrorCode,
  CrossrefResult,
  CrossrefWork,
  EnrichmentReport,
  EnrichmentResult,
} from './types';