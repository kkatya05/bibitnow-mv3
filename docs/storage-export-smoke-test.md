# B13 + B14: saved citations and BibTeX download

After GitHub Actions CI passes, download the latest `bibitnow-mv3-extension` artifact, unpack it, and reload it via `chrome://extensions` (unpacked directory containing `manifest.json`).

1. On an arXiv HTML article page, click **Inspect current page** and verify metadata fields are populated.
2. Press **Save citation**. It should appear in **Saved citations (1)**.
3. Close and reopen the popup. The saved record must still appear.
4. Save a second citation. Confirm the list count increases.
5. Press **Download .bib**. Chrome downloads `references.bib` containing both bibliography entries.
6. Save the same citation a second time and download again. The UI should show a collision warning, and generated BibTeX keys should be unique (e.g. `key`, `keya`).
7. Press **Delete** beside a saved citation, reopen the popup and ensure the record stays deleted.
8. When the list is empty, **Download .bib** must be disabled.

The old test UI buttons (**Show sample citation**, **Inspect current page**, **Preview error state**) remain in place. **Show sample citation** uses clearly labeled demo data; do not submit demo citations as real academic references.

Storage uses only `chrome.storage.local`, with no server sync. The export uses the existing BibTeX formatter; any BibTeX formatting bugs should be tracked separately and coordinated with participant A.
