# Architecture (initial proposal)

- `src/core/types.ts` — shared metadata contract (pending team approval)
- `src/core/extractors/` — deterministic metadata and site adapters
- `src/core/formatters/` — citation formats (BibTeX, RIS, EndNote)
- `src/popup/` — user interface
- `src/background/` — MV3 service worker
- `src/ai/` — optional and consent-gated fallback
- `tests/` — fixtures and automated checks

The popup currently inspects a page title and URL only. Citation extraction/export is not yet implemented.
