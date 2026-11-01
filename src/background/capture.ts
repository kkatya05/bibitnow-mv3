import { captureAndSend } from '../content/capture';
import {
  CAPTURE_REQUEST,
  CAPTURE_RESPONSE,
  isCaptureRequest,
  isCaptureResult,
  type CaptureResponse,
  type PageSnapshot,
} from '../content/messages';

const MAX_HTML_CHARACTERS = 1_000_000;
const CAPTURE_TIMEOUT_MS = 10_000;

type PendingCapture = {
  tabId: number;
  resolve: (snapshot: PageSnapshot) => void;
  reject: (error: Error) => void;
};

const pendingCaptures = new Map<string, PendingCapture>();

function captureTab(tabId: number, requestId: string): Promise<PageSnapshot> {
  return new Promise<PageSnapshot>((resolve, reject) => {
    if (pendingCaptures.has(requestId)) {
      reject(new Error('A capture with this request ID is already running.'));
      return;
    }

    const timeout = setTimeout(() => {
      pendingCaptures.delete(requestId);
      reject(new Error('Timed out waiting for page data.'));
    }, CAPTURE_TIMEOUT_MS);

    pendingCaptures.set(requestId, {
      tabId,
      resolve: (snapshot) => {
        clearTimeout(timeout);
        pendingCaptures.delete(requestId);
        resolve(snapshot);
      },
      reject: (error) => {
        clearTimeout(timeout);
        pendingCaptures.delete(requestId);
        reject(error);
      },
    });

    // Injection is requested only after an explicit popup click (activeTab).
    void chrome.scripting.executeScript({
      target: { tabId },
      func: captureAndSend,
      args: [requestId, MAX_HTML_CHARACTERS],
    }).catch((error: unknown) => {
      pendingCaptures.get(requestId)?.reject(
        error instanceof Error ? error : new Error(String(error)),
      );
    });
  });
}

/** Service-worker request/response bridge between popup and injected content script. */
export function registerCaptureMessaging(): void {
  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (isCaptureResult(message)) {
      const pending = pendingCaptures.get(message.requestId);
      // Only accept data from the tab that was explicitly requested.
      if (!pending || sender.tab?.id !== pending.tabId || sender.frameId !== 0) {
        sendResponse({ accepted: false });
        return false;
      }
      pending.resolve(message.snapshot);
      sendResponse({ accepted: true });
      return false;
    }

    if (isCaptureRequest(message)) {
      // A content script cannot request captures of arbitrary other tabs.
      if (sender.tab) {
        const denied: CaptureResponse = {
          type: CAPTURE_RESPONSE,
          ok: false,
          error: 'Page capture must be initiated from the extension popup.',
        };
        sendResponse(denied);
        return false;
      }

      void captureTab(message.tabId, message.requestId)
        .then((snapshot) => {
          const response: CaptureResponse = { type: CAPTURE_RESPONSE, ok: true, snapshot };
          sendResponse(response);
        })
        .catch((error: unknown) => {
          const response: CaptureResponse = {
            type: CAPTURE_RESPONSE,
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          };
          sendResponse(response);
        });

      // Required for asynchronous sendResponse in Manifest V3.
      return true;
    }

    // Avoid intercepting messages owned by other extension features.
    if (typeof message === 'object' && message !== null && 'type' in message &&
      (message as { type: unknown }).type === CAPTURE_REQUEST) {
      sendResponse({ type: CAPTURE_RESPONSE, ok: false, error: 'Invalid capture request.' });
    }
    return false;
  });
}
