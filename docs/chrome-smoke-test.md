# Chrome MV3 manual smoke test

Use a current stable desktop Chrome.

1. Run `npm install` and `npm run build`.
2. Verify `npm run verify:build` succeeds and `dist/manifest.json` contains `manifest_version: 3` plus Crossref/OpenAI/Anthropic host permissions.
3. Navigate to `chrome://extensions`, enable **Developer mode** and click **Load unpacked**.
4. Select the generated `dist/` folder (not the repository root).
5. Confirm the BibItNow! extension appears with no errors and that its toolbar icon can be pinned.
6. Open an ordinary public article page (not `chrome://` or the Chrome Web Store), then click the extension icon. The popup should capture automatically; **Refresh** repeats the capture.
7. Confirm that the popup displays the metadata extracted from the current page and that the source link points to the captured URL.
8. Check the extension's **Service worker** console for startup errors. Reload Chrome and verify the extension remains installed.

## AI fallback smoke test

1. Open **Settings**, choose a provider, save a test API key and enable **AI fallback**.
2. Test an HTML publication page missing title/authors/year, and `https://arxiv.org/abs/1706.03762`, whose core fields are already present but publication venue may be absent.
3. Open the extension popup (it captures automatically) or click **Refresh**; confirm the popup reports the AI fallback attempt and names any fields that were filled.
4. Verify that values already extracted by the normal parser or Crossref are unchanged.
5. Disable AI fallback and repeat. No provider request should be sent.
6. Test an invalid key or network failure. The original parsed citation must remain visible.

AI fallback is disabled by default. When enabled, a cleaned text excerpt (maximum 12,000 characters), page title/URL and existing metadata are sent to the selected provider. Raw HTML, scripts and page forms are not sent. The saved API key is stored locally without encryption; use a dedicated key with spending limits. PDF extraction is not part of this implementation.

Record the Chrome version, test URL, date, and pass/fail result before marking the manual smoke test complete.
