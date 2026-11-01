# Popup UI manual acceptance checklist — task B7

The extension has a UI preview, **not a production citation extractor**. No API key, external calls or borrowed BibItNow! code are used.

1. Download the `bibitnow-mv3-extension` artifact from a successful CI run. Unzip and load the folder containing `manifest.json` through `chrome://extensions` → **Load unpacked**. If an earlier version is already installed, click **Reload** on its extension card.
2. Open a regular HTML article page, click the extension icon. Initial state should say **Ready**.
3. Click **Show sample citation**. The **Loading…** state should appear, followed by **Result**. The sample must show title, authors, year, journal and other metadata fields with a clear **demo data** label.
4. Click **Inspect current page**. The **Result** should show that page's title and URL. Other bibliographic fields should be empty/unavailable — not invented.
5. Click **Preview error state**. An **Error** message should appear; click another button to recover.
6. Repeat inspection on a PDF page and on a restricted `chrome://` page. A PDF may have no title. Browser-protected pages may display a permission/error message.
7. Check layout at normal and enlarged Chrome font scaling, and verify focus via Tab/Enter/Space.

Acceptance: all three requested states (loading, result, error) are visible and result fields show test data. Content-script messaging and actual metadata extraction belong to separate tasks B8 and A6/A9.
