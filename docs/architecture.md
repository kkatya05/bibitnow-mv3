# Architecture (initial proposal)

- `src/core/types.ts` — shared metadata contract v1 (needs approval from all three contributors)
- `src/core/extractors/` — deterministic metadata and site adapters
- `src/core/formatters/` — citation formats (BibTeX, RIS, EndNote)
- `src/popup/` — user interface
- `src/background/` — MV3 service worker
- `src/ai/` — optional and consent-gated fallback
- `tests/` — fixtures and automated checks

The popup captures an inert page snapshot, extracts metadata from meta tags, site adapters and JSON-LD, optionally enriches it through Crossref, and then runs AI fallback when title/authors/year or high-value DOI/publication venue fields remain missing and the user enabled the feature. Storage and `.bib` export are implemented. AI providers are called from the extension popup using a bounded text-only page context; AI values fill empty fields only.
