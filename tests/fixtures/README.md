# Test fixtures

Offline HTML snapshots for parser tests. **No network requests are made during Vitest runs.**

## Sources and capture dates

| Fixture | Source | Captured |
|---|---|---|
| `arxiv/abs.html` | arXiv abstract page | 2026-11-16 |
| `ieee/article.html` | IEEE Xplore article page | 2026-11-16 |
| `acm/article.html` | ACM Digital Library article | 2026-11-16 |
| `springer/article.html` | SpringerLink article | 2026-11-16 |
| `sciencedirect/article.html` | ScienceDirect article | 2026-11-16 |
| `google-scholar/article.html` | Google Scholar record | 2026-11-16 |
| `jsonld/article.html` | Hand-built schema.org ScholarlyArticle | 2026-11-16 |
| `incomplete/minimal.html` | Hand-built incomplete page | 2026-11-16 |

## Rules

- HTML is trimmed to `<head>` (and minimal body) and contains only `meta`, `script[type="application/ld+json"]`, `title`, and `link[rel="canonical"]`.
- No cookies, tokens, tracking parameters, or personal data are stored.
- `.expected.json` files are filled **manually** from the publisher-visible metadata, not from parser output.
- All files are UTF-8 and use relative/absolute URLs that are inert inside jsdom.
- `manifest.json` records the canonical URL, page type, and known limitations.
