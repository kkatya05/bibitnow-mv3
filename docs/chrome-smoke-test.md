# Chrome MV3 manual smoke test — B4

Use a current stable desktop Chrome.

1. Run `npm install` and `npm run build`.
2. Verify `npm run verify:build` succeeds and `dist/manifest.json` contains `manifest_version: 3`.
3. Navigate to `chrome://extensions`, enable **Developer mode** and click **Load unpacked**.
4. Select the generated `dist/` folder (not the repository root).
5. Confirm the card **BibItNow MV3 (development)** appears with no errors and that the toolbar icon can be pinned.
6. Open an ordinary public web page (not `chrome://` or the Chrome Web Store), click the extension icon, and confirm the popup opens.
7. Click **Inspect current page**. Expected result: a JSON object with the page's `title` and `url`.
8. Check the extension's **Service worker** console for startup errors. Reload Chrome and verify the extension remains installed.

**Scope:** This only tests the MV3 shell. The extractor, citation formats, AI and full popup states are not implemented. Some Chrome internal pages cannot be injected because of browser restrictions.

Record the Chrome version, test URL, date, and pass/fail result here before marking task B4 complete.
