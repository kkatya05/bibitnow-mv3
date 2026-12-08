# Popup and AI fallback manual acceptance checklist

## Basic citation flow

1. Run `npm run build`, then load the generated `dist/` folder through `chrome://extensions` → **Load unpacked**.
2. Open a regular HTML article page and click the BibItNow! extension icon.
3. The popup automatically captures the active page. Use **Refresh** to repeat the capture manually.
4. Check Crossref behavior with a page that has a DOI and with a page that does not. Crossref errors must not discard the original extracted metadata.
5. Check copying, downloading and local saving of the generated citation.

## AI fallback flow

1. Open **Settings**, choose OpenAI or Anthropic, save a corresponding API key and enable **AI fallback**. AI is disabled by default.
2. Use **Test API connection** in Settings. The test sends synthetic text only (not the active page) and should report a successful provider response. It can be used even when AI fallback is disabled.
3. Confirm that the AI notice explains that a bounded page-text excerpt (up to 12,000 characters), page URL/title and existing metadata are sent when title/authors/year or DOI/publication venue (publisher for books) are missing.
4. Test both a page missing title/authors/year and `https://arxiv.org/abs/1706.03762`, where those core fields are present but DOI/publication venue may be absent. The popup captures automatically on open; **Refresh** repeats the test.
5. Confirm that the popup displays an AI recovery loading state and then reports which empty fields were filled, or that no additional metadata was found.
6. Confirm that existing parser values remain unchanged even when the AI response proposes different values.
7. Repeat with AI disabled. No provider request should be made.
8. Repeat with AI enabled but no saved API key. The citation should still be displayed and the popup should explain that a key is required.
9. Test an invalid key, provider quota/rate-limit response and network timeout. In each case, the original metadata should remain available.
10. On a test page where AI can identify a DOI absent from the parser metadata, confirm that Crossref performs a follow-up enrichment when Crossref is enabled.

## Privacy and security checks

- Inspect provider requests and confirm that raw HTML, scripts and page source are not sent.
- Confirm that page text is capped at 12,000 characters and that scripts, navigation, footer, forms and hidden blocks are omitted.
- Confirm that API keys are not written to console logs, popup text or request bodies; they are used only in the provider authentication header.
- Remember that keys in `chrome.storage.local` are not encrypted. Direct browser API access is an explicit BYOK trade-off, not a secure secret vault.

Some browser-internal pages cannot be captured because of Chrome restrictions. PDF extraction is not part of this AI fallback implementation.
