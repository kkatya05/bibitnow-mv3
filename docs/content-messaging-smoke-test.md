# Task B8 — Content script and messaging manual verification

## Architecture

```text
Popup: Inspect current page
  -> chrome.runtime.sendMessage({ type: 'bibitnow/capture-request', tabId, requestId })
Service worker: validates request and calls chrome.scripting.executeScript(...)
  -> injected captureAndSend() reads document.documentElement.outerHTML
Content script: chrome.runtime.sendMessage({ type: 'bibitnow/capture-result', snapshot })
Service worker: validates sender tab/frame and forwards snapshot as original response
Popup: displays page title, URL and HTML capture character count
```

The HTML is transferred locally inside Chrome's extension messaging. It is **not** uploaded, saved to chrome.storage, logged, or sent to an AI service. Collection occurs only after pressing **Inspect current page** and uses the `activeTab` grant. Responses are capped at 1,000,000 characters and indicate truncation.

## Smoke test (after merging task B7)

1. In a successful PR B8 GitHub Actions run, download the `bibitnow-mv3-extension` artifact, unzip and reload it from `chrome://extensions`.
2. Open a normal HTML page such as `https://arxiv.org/abs/...` and press **Inspect current page**.
3. Confirm the popup says **Result**, displays the actual page title and URL, and reports **HTML captured: N characters** (N > 0).
4. Verify other bibliographic fields remain `—` until A's extractor is integrated; they must not be invented from HTML.
5. Open a browser-protected page (e.g. `chrome://settings`); the popup should show **Error** rather than hanging.
6. If inspecting an arXiv PDF, the browser's PDF viewer can have a blank title; this is expected at this stage.
7. Preview **Show sample citation** and **Preview error state** to check B7 still works.

This is a B8 transport implementation, **not** the Highwire/JSON-LD parser (A6/A9). The capture limit may need adjustment once fixture tests and adapter requirements are known.
