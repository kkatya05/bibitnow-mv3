# Crossref enrichment

Optional client for `https://api.crossref.org/works/{doi}`.

## What it does

- Normalises a DOI (`10.x/...`, `https://doi.org/...`, `doi:...`).
- Fetches Crossref metadata with a 10 s timeout (configurable).
- Maps Crossref fields to `Metadata` (`src/core/types.ts`).
- Fills only empty fields; never overwrites non-empty values.
- Returns `EnrichmentReport`:
  - `filled` — fields filled from Crossref;
  - `conflicts` — extracted vs. Crossref mismatches (useful against AI hallucinations);
  - `doiMatched` — whether the extracted DOI equals the Crossref DOI.

## Error codes

`invalid_doi` · `not_found` · `rate_limited` · `server_error` · `network_error` · `invalid_response` · `doi_mismatch` · `timeout`

## Usage

```ts
import { enrichWithCrossref } from './src/core/crossref';

const result = await enrichWithCrossref(extracted, '10.1038/nature12373', {
  mailto: 'you@example.com', // polite pool
  timeoutMs: 10_000,
});

if (result.ok) {
  console.log(result.metadata, result.report);
} else {
  console.error(result.error.code, result.error.message);
}
