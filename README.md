# BibItNow! MV3

Modernized Manifest V3 browser extension for capturing research-page metadata and turning it into reusable citations.

> **Project status:** active development. The extension supports local metadata extraction, publisher-specific adapters, BibTeX/RIS/EndNote output, local saved citations, and optional Crossref DOI enrichment. The AI fallback settings are placeholders only: no AI provider requests are implemented yet.

## What it does

1. Open a research article page in Chrome.
2. Click the BibItNow! extension button and capture the current page.
3. BibItNow! reads page metadata locally and builds a citation preview.
4. Review the extracted fields and choose an output format.
5. Copy the citation, download it, or save it in the extension's local library.
6. Export saved records together as a .bib file.

Review the preview before citing. If the source page does not provide enough information, BibItNow! reports missing fields rather than inventing bibliographic data.

## Features

- **Manifest V3 architecture:** popup, module service worker, on-demand content capture via chrome.scripting.executeScript, and Chrome local storage.
- **Metadata extraction:** Highwire Press citation_* tags, Dublin Core, Open Graph, and Schema.org JSON-LD.
- **Publisher adapters:** domain-specific fallbacks for arXiv, ACM Digital Library, Google Scholar, IEEE Xplore, ScienceDirect, and Springer.
- **arXiv HTML fallback:** on an arXiv /html/ page, the extension attempts to retrieve the corresponding /abs/ page on the same origin when citation metadata is missing.
- **Crossref enrichment:** when a DOI is available and Crossref is enabled, missing fields can be filled from Crossref. Existing extracted values are not overwritten. Crossref can be disabled in Options.
- **Citation formats:** BibTeX (.bib), RIS (.ris), and EndNote tagged format (.enw).
- **Saved citations:** save and delete records in chrome.storage.local; download all saved records as one BibTeX file. Duplicate BibTeX keys are made unique in a combined export.
- **Settings:** choose the default export format and enable/disable Crossref metadata enrichment.

## Install in Chrome (unpacked development build)

### Requirements

- Desktop Google Chrome or another Chromium browser with Manifest V3 support.
- Node.js and npm.
- Git, or download the repository as a ZIP.

### 1. Get the source code

Clone the repository and enter its directory:

~~~bash
git clone https://github.com/kkatya05/bibitnow-mv3.git
cd bibitnow-mv3
~~~

If you downloaded a ZIP, extract it and open a terminal in the extracted bibitnow-mv3 folder.

### 2. Install dependencies

~~~bash
npm install
~~~

### 3. Build the extension

~~~bash
npm run build
npm run verify:build
~~~

The loadable extension is generated in the dist/ directory. Load dist, not the repository root.

### 4. Load it in Chrome

1. Open chrome://extensions in Chrome.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select the project's dist/ folder.
5. Confirm that **BibItNow MV3 (development)** appears and has no load errors.
6. Optionally pin the extension using the puzzle-piece menu in the Chrome toolbar.

### 5. Capture your first citation

1. Open a public research article page in a normal browser tab.
2. Click the BibItNow! toolbar icon.
3. In the popup, click **Inspect current page** (or **Refresh** to capture again).
4. Review the metadata fields and any missing-field warning.
5. Select BibTeX, RIS, or EndNote.
6. Use **Copy citation** or **Download file**. To keep the record in the extension, click **Save current**.

The popup also provides a source-page link and a Google Scholar title search when a title is available.

### 6. Configure preferences

Open the popup's **Settings** button (or the extension's **Details → Extension options** page).

- **Default citation format:** BibTeX, RIS, or EndNote.
- **Enable Crossref:** on by default. If a DOI is present, Crossref can enrich missing citation fields. Turn it off to skip this external lookup.
- **AI-assisted extraction:** the controls for AI provider and API key are preparatory only. AI is marked **Not connected yet** and no AI requests are sent. Saving an API key does not activate AI extraction.

### Updating an existing unpacked installation

1. Pull or download the latest source.
2. Run npm install if dependencies changed.
3. Run npm run build.
4. Open chrome://extensions and click **Reload** on the BibItNow! card.

## How metadata extraction works

Capture starts only after an explicit action in the popup. The Manifest V3 service worker requests the active tab's page snapshot through the content capture function. Capture is bounded to 1,000,000 HTML characters and has a timeout. The background validates that the response came from the requested tab and main frame.

The HTML is parsed as an inert document; page scripts are not executed by the extractor. Metadata sources are combined field-by-field:

1. Generic citation metadata (Highwire citation_*, Dublin Core, Open Graph).
2. A publisher adapter selected by the page hostname.
3. Schema.org JSON-LD article data.
4. The document title and canonical/current URL as basic fallbacks.

The final record uses a shared Metadata shape. Missing information stays missing rather than being fabricated. A page title and URL alone are not treated as a complete bibliographic record.

### Crossref DOI enrichment

If the setting is enabled and a DOI was extracted, the popup calls the Crossref Works API. DOI forms are normalized before lookup. The request has a 10-second timeout and explicit error handling (invalid DOI, not found, rate limit, server/network error, invalid response, DOI mismatch, timeout). Only empty metadata fields are filled; already extracted values are retained. Crossref failures do not replace the ordinary extraction result.

Crossref is an external service: when enabled, the DOI is sent to Crossref to retrieve bibliographic metadata. You can disable this lookup in Settings.

## How this differs from the earlier project prototype

The first repository prototype was primarily an MV3 capture shell with basic metadata extraction and a BibTeX preview. The current implementation has moved beyond that baseline:

| Area | Earlier prototype | Current MV3 implementation |
|---|---|---|
| Browser integration | Initial MV3 shell and capture flow | MV3 service worker + validated popup/background/content messaging and on-demand capture |
| Metadata extraction | Generic meta tags and JSON-LD | Generic metadata + six domain-routed publisher adapters + arXiv HTML-to-abstract fallback |
| Citation output | BibTeX preview | BibTeX, RIS, and EndNote with copy/download |
| Saved library | Not available in the initial prototype | Save/delete citations locally and export a combined .bib file |
| Metadata completion | No Crossref integration | Optional DOI-based Crossref enrichment that fills missing fields without overwriting extracted values |
| Settings | Minimal prototype | Options page with default format and Crossref preference |
| Quality checks | Initial unit/smoke tests | Fixture-driven regression tests for eight offline HTML snapshots, unit tests, lint, production build and build verification |

**Practical win:** fewer manual steps after opening an article; more structured metadata on supported publisher pages; three interoperable citation formats instead of a BibTeX-only preview; a reusable local citation list; and Crossref as a controlled way to fill missing DOI-linked fields. The fixture suite also makes extractor regressions easier to catch.

This is not a claim of full feature parity with the classic BibItNow! extension. Some original capabilities (for example PDF workflows, hotkeys, APA/MLA and user-defined formats) are not documented as implemented in this repository. Site markup can change, so live-page acceptance testing is still necessary.

## Development

~~~bash
npm install
npm run dev          # Vite development server / extension development
npm run test         # Vitest suite
npm run lint         # ESLint
npm run format       # Prettier check
npm run build        # TypeScript check + production build
npm run verify:build # Verify generated MV3 build
~~~

Automated fixture tests are offline; they do not call publisher sites or Crossref. Crossref client behavior is tested with local fixtures/mocks.

## Project structure

~~~text
manifest.config.ts           # Manifest V3 configuration
src/
  background/                # Service worker and capture coordination
  content/                   # On-demand page capture and message contracts
  core/
    extractors/              # Generic extractors and publisher adapters
    crossref/                # DOI lookup and metadata enrichment
    formatters/              # BibTeX formatter
    settings.ts              # Preferences and API-key storage helpers
    storage.ts               # Saved citation records
    bib-export.ts            # Combined BibTeX export
  options/                   # Extension settings page
  popup/                     # Capture UI, citation formats, preview and export
tests/
  fixtures/                  # Offline HTML and manually maintained expected metadata
docs/                        # Architecture and manual test notes
~~~

## Privacy and security notes

- Page capture is initiated by the user from the popup; the extension does not continuously scan tabs.
- Captured HTML is processed locally for metadata extraction.
- When Crossref is enabled and a DOI is found, the DOI is sent to Crossref for lookup.
- No AI provider requests are implemented at this time.
- The prepared AI API-key setting uses chrome.storage.local. Chrome local storage is profile-local but is not an encrypted password vault. Avoid shared or untrusted browser profiles for sensitive keys, and never commit keys to the repository.
- The extractor treats page content as untrusted input and parses captured HTML without executing its scripts.

## Testing and manual acceptance

Run the automated checks before submitting changes:

~~~bash
npm run lint
npm test
npm run build
npm run verify:build
~~~

For browser acceptance, use the checklist in [docs/chrome-smoke-test.md](docs/chrome-smoke-test.md). Test representative live pages from each supported publisher, including incomplete metadata cases. Record browser version, URL, date, and pass/fail results. The presence of an offline fixture does not guarantee that the publisher's current live DOM still matches it.

## Known limitations

- AI fallback is **not implemented**. AI provider selection and API-key storage are preparatory settings only.
- Crossref enrichment requires a DOI to be extracted first and depends on Crossref availability/rate limits.
- Publisher-specific adapters depend on page metadata and selectors that publishers may change.
- The fixture suite is an offline regression baseline, not a substitute for live browser testing.
- This repository does not yet claim full parity with every classic BibItNow! feature.
- The extension manifest currently identifies this as a development build (BibItNow MV3 (development), version 0.1.0); this is not a Chrome Web Store release guide.

## License and provenance

Review [docs/repository-policy.md](docs/repository-policy.md) and [docs/compatibility.md](docs/compatibility.md) before redistribution or Chrome Web Store publication. Confirm the provenance and license of any upstream-derived code, adapters, names, branding, and assets. Do not assume compatibility or permission to reuse original branding from feature similarity alone.

## Links

- [Repository](https://github.com/kkatya05/bibitnow-mv3)
- [Architecture notes](docs/architecture.md)
- [Publisher compatibility checklist](docs/compatibility.md)
- [Chrome manual smoke test](docs/chrome-smoke-test.md)
- [Crossref enrichment notes](src/core/crossref/README.md)
