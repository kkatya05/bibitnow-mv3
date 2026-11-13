import './style.css';
import { makeDemoMetadata, metadataFields, type PopupState } from './model';
import { CAPTURE_REQUEST, isCaptureResponse } from '../content/messages';
import { extractFromHtml } from '../core/extractors';
import { toBibtex } from '../core/formatters/bibtex';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Popup mount point missing');

app.innerHTML = `
  <header>
    <h1>BibItNow MV3</h1>
    <p>Bibliographic metadata preview</p>
  </header>
  <nav class="actions" aria-label="Popup preview actions">
    <button id="demo" type="button">Show sample citation</button>
    <button id="inspect" type="button">Inspect current page</button>
    <button id="error" type="button" class="secondary">Preview error state</button>
  </nav>
  <section id="status" role="status" aria-live="polite"></section>
  <section id="details" aria-label="Citation fields"></section>
  <footer>This is a UI prototype. Citation parsing and export are not implemented yet.</footer>
`;

const status = document.querySelector<HTMLElement>('#status');
const details = document.querySelector<HTMLElement>('#details');
const demoButton = document.querySelector<HTMLButtonElement>('#demo');
const inspectButton = document.querySelector<HTMLButtonElement>('#inspect');
const errorButton = document.querySelector<HTMLButtonElement>('#error');
if (!status || !details || !demoButton || !inspectButton || !errorButton) {
  throw new Error('Popup controls are missing');
}

const controls = [demoButton, inspectButton, errorButton];
let requestId = 0;

function render(state: PopupState, captureInfo?: string): void {
  if (!status || !details) return;
  status.replaceChildren();
  details.replaceChildren();
  for (const button of controls) button.disabled = state.status === 'loading';

  const heading = document.createElement('strong');
  const message = document.createElement('p');
  if (state.status === 'idle') {
    heading.textContent = 'Ready';
    message.textContent = 'Choose an action to preview the popup states.';
  } else if (state.status === 'loading') {
    heading.textContent = 'Loading…';
    message.textContent = state.message;
  } else if (state.status === 'error') {
    heading.textContent = 'Error';
    message.textContent = state.message;
    status.classList.add('error');
  } else {
    heading.textContent = 'Result';
    message.textContent = state.source === 'demo'
      ? 'Demo data — not extracted from a real article.'
      : 'Extracted from page meta tags and JSON-LD. Check the fields before use.';
    const list = document.createElement('dl');
    for (const field of metadataFields(state.metadata)) {
      const label = document.createElement('dt');
      label.textContent = field.label;
      const value = document.createElement('dd');
      value.textContent = field.value || '—';
      list.append(label, value);
    }
    const bibtex = document.createElement('pre');
    bibtex.textContent = toBibtex(state.metadata);
    details.append(list, bibtex);
    if (captureInfo) {
      const info = document.createElement('p');
      info.textContent = captureInfo;
      details.append(info);
    }
  }
  if (state.status !== 'error') status.classList.remove('error');
  status.append(heading, message);
}

function nextRequest(): number {
  requestId += 1;
  return requestId;
}

demoButton.addEventListener('click', () => {
  const current = nextRequest();
  render({ status: 'loading', message: 'Preparing sample citation…' });
  queueMicrotask(() => {
    if (current === requestId) render({ status: 'result', metadata: makeDemoMetadata(), source: 'demo' });
  });
});

inspectButton.addEventListener('click', async () => {
  const current = nextRequest();
  render({ status: 'loading', message: 'Reading page HTML through the service worker…' });
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) throw new Error('No active tab is available.');
    const response: unknown = await chrome.runtime.sendMessage({
      type: CAPTURE_REQUEST,
      requestId: `capture-${Date.now()}-${current}`,
      tabId: tab.id,
    });
    if (current !== requestId) return;
    if (!isCaptureResponse(response)) throw new Error('Invalid response from the service worker.');
    if (!response.ok) throw new Error(response.error);
    const snapshot = response.snapshot;
    render(
      { status: 'result', metadata: extractFromHtml(snapshot.html, snapshot.url), source: 'page' },
      `HTML captured: ${snapshot.html.length} characters${snapshot.truncated ? ' (truncated)' : ''}.`,
    );
  } catch (error) {
    if (current === requestId) render({
      status: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

errorButton.addEventListener('click', () => {
  nextRequest();
  render({ status: 'error', message: 'Demo error: this shows how failures will appear.' });
});

render({ status: 'idle' });
