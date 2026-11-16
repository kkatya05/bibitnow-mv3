import type { CrossrefApiResponse, CrossrefResult, CrossrefWork } from './types';

const CROSSREF_API_BASE = 'https://api.crossref.org/works';
const DEFAULT_TIMEOUT_MS = 10_000;
const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/i;

export interface FetchCrossrefOptions {
  timeoutMs?: number;
  mailto?: string;
  fetchImpl?: typeof fetch;
}

export function normalizeDoi(value: string): string | undefined {
  let doi = value.trim();
  const prefixes = [
    'https://doi.org/',
    'http://doi.org/',
    'https://dx.doi.org/',
    'http://dx.doi.org/',
    'doi:',
  ];
  const lower = doi.toLowerCase();
  for (const prefix of prefixes) {
    if (lower.startsWith(prefix)) {
      doi = doi.slice(prefix.length);
      break;
    }
  }
  doi = doi.trim().replace(/[.,;]+$/, '');
  if (!DOI_PATTERN.test(doi)) return undefined;
  return doi;
}

export async function fetchCrossrefWork(
  rawDoi: string,
  options: FetchCrossrefOptions = {},
): Promise<CrossrefResult> {
  const doi = normalizeDoi(rawDoi);
  if (!doi) {
    return {
      ok: false,
      error: { code: 'invalid_doi', message: 'A valid DOI is required.' },
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const url = new URL(`${CROSSREF_API_BASE}/${encodeURIComponent(doi)}`);
  if (options.mailto) url.searchParams.set('mailto', options.mailto);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url.toString(), {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BibItNow-MV3/0.1 (https://github.com/bibitnow-mv3)',
      },
    });

    if (response.status === 404) {
      return {
        ok: false,
        error: { code: 'not_found', message: 'Crossref did not find the supplied DOI.', status: 404 },
      };
    }
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      return {
        ok: false,
        error: {
          code: 'rate_limited',
          message: `Crossref rate limit reached${retryAfter ? `; retry after ${retryAfter}s` : ''}.`,
          status: 429,
        },
      };
    }
    if (response.status >= 500) {
      return {
        ok: false,
        error: {
          code: 'server_error',
          message: `Crossref server error (HTTP ${response.status}).`,
          status: response.status,
        },
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        error: {
          code: 'invalid_response',
          message: `Unexpected Crossref HTTP status ${response.status}.`,
          status: response.status,
        },
      };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return {
        ok: false,
        error: { code: 'invalid_response', message: 'Crossref returned invalid JSON.' },
      };
    }

    if (!isCrossrefApiResponse(payload)) {
      return {
        ok: false,
        error: { code: 'invalid_response', message: 'Crossref returned an unusable response envelope.' },
      };
    }

    const observedDoi = normalizeDoi(payload.message.DOI);
    if (observedDoi?.toLowerCase() !== doi.toLowerCase()) {
      return {
        ok: false,
        error: { code: 'doi_mismatch', message: 'Crossref returned metadata for a different DOI.' },
      };
    }

    return { ok: true, work: payload.message };
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name === 'AbortError') {
      return {
        ok: false,
        error: { code: 'timeout', message: `Crossref request timed out after ${timeoutMs} ms.` },
      };
    }
    return {
      ok: false,
      error: { code: 'network_error', message: 'Crossref request failed due to a network error.' },
    };
  } finally {
    clearTimeout(timer);
  }
}

function isCrossrefApiResponse(value: unknown): value is CrossrefApiResponse {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (v.status !== 'ok') return false;
  const message = v.message;
  if (typeof message !== 'object' || message === null) return false;
  return typeof (message as Record<string, unknown>).DOI === 'string';
}