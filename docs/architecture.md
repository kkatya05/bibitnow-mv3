# Architecture (initial proposal)

- `src/core/types.ts` — shared metadata contract v1 (needs approval from all three contributors)
- `src/core/extractors/` — deterministic metadata and site adapters
- `src/core/formatters/` — citation formats (BibTeX, RIS, EndNote)
- `src/popup/` — user interface
- `src/background/` — MV3 service worker
- `src/ai/` — optional and consent-gated fallback
- `tests/` — fixtures and automated checks

The popup captures the page HTML, extracts metadata from meta tags and JSON-LD and shows a BibTeX preview. Storage, `.bib` export, site adapters and the AI fallback are not implemented yet.
