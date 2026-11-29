/**
 * Internal extension messages for a one-shot DOM capture.
 * Page HTML stays inside the browser extension; no network transfer occurs.
 */
export const CAPTURE_REQUEST = 'bibitnow/capture-request' as const;
export const CAPTURE_RESULT = 'bibitnow/capture-result' as const;
export const CAPTURE_RESPONSE = 'bibitnow/capture-response' as const;

export interface PageSnapshot {
  title: string;
  url: string;
  html: string;
  truncated: boolean;
  metadataHtml?: string;
  metadataUrl?: string;
}

export interface CaptureRequest {
  type: typeof CAPTURE_REQUEST;
  requestId: string;
  tabId: number;
}

export interface CaptureResult {
  type: typeof CAPTURE_RESULT;
  requestId: string;
  snapshot: PageSnapshot;
}

export type CaptureResponse =
  | { type: typeof CAPTURE_RESPONSE; ok: true; snapshot: PageSnapshot }
  | { type: typeof CAPTURE_RESPONSE; ok: false; error: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isCaptureRequest(value: unknown): value is CaptureRequest {
  return isObject(value) &&
    value.type === CAPTURE_REQUEST &&
    typeof value.requestId === 'string' &&
    value.requestId.length > 0 &&
    value.requestId.length < 150 &&
    typeof value.tabId === 'number' &&
    Number.isSafeInteger(value.tabId) &&
    value.tabId >= 0;
}

export function isPageSnapshot(value: unknown): value is PageSnapshot {
  return isObject(value) &&
    typeof value.title === 'string' &&
    typeof value.url === 'string' &&
    typeof value.html === 'string' &&
    typeof value.truncated === 'boolean' &&
    (value.metadataHtml === undefined || typeof value.metadataHtml === 'string') &&
    (value.metadataUrl === undefined || typeof value.metadataUrl === 'string');
}

export function isCaptureResult(value: unknown): value is CaptureResult {
  return isObject(value) &&
    value.type === CAPTURE_RESULT &&
    typeof value.requestId === 'string' &&
    isPageSnapshot(value.snapshot);
}

export function isCaptureResponse(value: unknown): value is CaptureResponse {
  return isObject(value) &&
    value.type === CAPTURE_RESPONSE &&
    ((value.ok === true && isPageSnapshot(value.snapshot)) ||
      (value.ok === false && typeof value.error === 'string'));
}
