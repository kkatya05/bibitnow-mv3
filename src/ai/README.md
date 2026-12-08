# AI fallback

AI fallback is an optional recovery step after deterministic page extraction and
Crossref enrichment. It runs when the user has enabled it and one or more core
bibliographic fields are missing: title, authors, publication year, DOI, venue,
volume, issue, pages, publisher or publication type. This lets it enrich otherwise
complete arXiv records where the page metadata omits the later proceedings or
journal reference.

## Data flow

1. The popup obtains an inert page snapshot through the existing MV3 capture flow.
2. The normal extractors run, followed by Crossref when enabled and a DOI exists.
3. The extension builds a text-only context from the largest `main`, `article`,
   or `[role="main"]` block (or the body fallback). Scripts, navigation, forms,
   footers, hidden elements and raw HTML are excluded. The excerpt is capped at
   12,000 characters.
4. The selected provider receives the page title, page URL, current `Metadata`
   object and bounded text excerpt.
5. The prompt requires an independent best-effort attempt for every missing
   field. A high-confidence exact match on DOI/arXiv ID or title+authors may use
   learned bibliographic knowledge when page metadata omits the published record;
   those values are marked in `inferredFields` and shown with a verification warning.
6. The response is parsed and validated. AI only fills empty fields; values from
   normal extractors and Crossref are never overwritten.
7. If AI discovers a DOI that was not present before, Crossref is queried once
   more to complete remaining fields. (arXiv-issued DOIs are DataCite records and
   may not exist in Crossref.)

## Provider connection test

The Settings page includes **Test API connection**. It performs a small real
request using the selected provider and the typed or stored key, independently
of the current page and `aiEnabled` flag. The test sends only synthetic test
text, never the active page or saved citation. A successful response verifies
that the key, endpoint, model and browser permission path work together. The
request consumes a small amount of provider API usage.

## Providers

- OpenAI Responses API (`gpt-6-luna`) with strict JSON Schema output.
- Anthropic Messages API (`claude-haiku-4-5-20251001`) with JSON-only prompt
  output followed by local validation.

Provider requests are made from the extension popup, not from a page content
script. API keys are read from `chrome.storage.local` only at request time and
are never logged. Chrome local storage is not encrypted; use a personal,
trusted browser profile and do not commit keys.

## Privacy and opt-in

AI is disabled by default. Enabling **AI fallback** in Settings is the user's
opt-in to send a cleaned page-text excerpt (up to 12,000 characters), the page
URL/title and extracted citation metadata to the selected third-party provider.
The original HTML and page scripts are not sent. Provider processing and API
charges are subject to the provider's account terms. This BYOK direct-browser
model is a convenience for a locally installed extension, not a secure secret
vault: anyone with access to the browser profile or extension debugging tools
may retrieve the key. Use a dedicated key with spending limits. A server-side
proxy is safer for a publicly distributed extension. Anthropic organizations
that block browser-origin API calls (for example, some ZDR or customer-managed
encryption configurations) may reject direct requests even with the required
browser-access header.

## Error behavior

Provider errors, invalid model output and timeouts do not stop citation
extraction. The popup keeps the original metadata and displays a diagnostic
message. Model values are treated as untrusted: strings and authors are bounded,
years are range-checked, DOI syntax is validated, and only known citation types
are accepted.
