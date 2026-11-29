import './style.css';
import { makeDemoMetadata, metadataFields, type PopupState } from './model';
import { CAPTURE_REQUEST, isCaptureResponse } from '../content/messages';
import { extractFromHtml } from '../core/extractors';
import { toBibtex } from '../core/formatters/bibtex';
import { listRecords, saveRecord, deleteRecord, type SavedRecord } from '../core/storage';
import { buildBibExport } from '../core/bib-export';
import type { Metadata } from '../core/types';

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
  <div class="save-controls"><button id="save" type="button" disabled>Save citation</button></div>
  <section id="saved" aria-label="Saved citations">
    <h2>Saved citations <span id="record-count">(0)</span></h2>
    <p id="storage-message" role="status"></p>
    <ul id="record-list"></ul>
    <button id="export" type="button" disabled>Download .bib</button>
  </section>
  <footer>Bibliography is stored locally in this browser. Review extracted fields before export.</footer>
`;

const status = document.querySelector<HTMLElement>('#status');
const details = document.querySelector<HTMLElement>('#details');
const demoButton = document.querySelector<HTMLButtonElement>('#demo');
const inspectButton = document.querySelector<HTMLButtonElement>('#inspect');
const errorButton = document.querySelector<HTMLButtonElement>('#error');
if (!status || !details || !demoButton || !inspectButton || !errorButton) {
  throw new Error('Popup controls are missing');
}

const saveButton = document.querySelector<HTMLButtonElement>('#save');
const exportButton = document.querySelector<HTMLButtonElement>('#export');
const recordList = document.querySelector<HTMLUListElement>('#record-list');
const countLabel = document.querySelector<HTMLElement>('#record-count');
const storageMessage = document.querySelector<HTMLElement>('#storage-message');
if (!saveButton || !exportButton || !recordList || !countLabel || !storageMessage) {
  throw new Error('Citation storage controls are missing');
}

const controls = [demoButton, inspectButton, errorButton];
let displayedMetadata: Metadata | null = null;
let savedRecords: SavedRecord[] = [];
let busyStorage = false;

function showStorageMessage(message: string): void {
  if (storageMessage) storageMessage.textContent = message;
}

function updateStorageControls(): void {
  if (saveButton) saveButton.disabled = busyStorage || !displayedMetadata?.title.trim();
  if (exportButton) exportButton.disabled = busyStorage || savedRecords.length === 0;
}

function renderSavedRecords(): void {
  if (!recordList || !countLabel) return;
  countLabel.textContent = `(${savedRecords.length})`;
  recordList.replaceChildren();
  for (const record of savedRecords) {
    const item = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = record.metadata.title;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Delete';
    remove.className = 'secondary remove';
    remove.disabled = busyStorage;
    remove.setAttribute('aria-label', `Delete ${record.metadata.title}`);
    remove.addEventListener('click', () => { void removeSavedRecord(record.id); });
    item.append(label, remove);
    recordList.append(item);
  }
  updateStorageControls();
}

async function refreshSavedRecords(): Promise<void> {
  savedRecords = await listRecords();
  renderSavedRecords();
}

async function removeSavedRecord(id: string): Promise<void> {
  if (busyStorage) return;
  busyStorage = true;
  renderSavedRecords();
  try {
    await deleteRecord(id);
    await refreshSavedRecords();
    showStorageMessage('Citation deleted.');
  } catch (error) {
    showStorageMessage(`Could not delete citation: ${String(error)}`);
  } finally {
    busyStorage = false;
    renderSavedRecords();
  }
}

let requestId = 0;

function render(state: PopupState, captureInfo?: string): void {
  if (!status || !details) return;
  status.replaceChildren();
  details.replaceChildren();
  for (const button of controls) button.disabled = state.status === 'loading';
  displayedMetadata = state.status === 'result' ? state.metadata : null;
  updateStorageControls();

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
      {
        status: 'result',
        metadata: extractFromHtml(snapshot.metadataHtml ?? snapshot.html, snapshot.metadataUrl ?? snapshot.url),
        source: 'page',
      },
      `HTML captured: ${snapshot.html.length} characters${snapshot.truncated ? ' (truncated)' : ''}.` +
        (snapshot.metadataHtml ? ' Citation metadata read from the arXiv abstract page.' : ''),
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


saveButton.addEventListener('click', async () => {
  if (busyStorage || !displayedMetadata?.title.trim()) return;
  const metadata = displayedMetadata;
  busyStorage = true;
  renderSavedRecords();
  try {
    await saveRecord(metadata);
    await refreshSavedRecords();
    showStorageMessage('Citation saved locally.');
  } catch (error) {
    showStorageMessage(`Could not save citation: ${String(error)}`);
  } finally {
    busyStorage = false;
    renderSavedRecords();
  }
});

exportButton.addEventListener('click', async () => {
  if (busyStorage) return;
  busyStorage = true;
  renderSavedRecords();
  try {
    await refreshSavedRecords();
    const result = buildBibExport(savedRecords);
    if (!result.count) {
      showStorageMessage('No citations to export.');
      return;
    }
    const blob = new Blob([result.content], { type: 'application/x-bibtex;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = 'references.bib';
      link.style.display = 'none';
      document.body.append(link);
      link.click();
      link.remove();
    } finally {
      // Keep the blob URL alive while Chrome starts the download.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }
    const warning = result.duplicateKeys.length
      ? ` Warning: ${result.duplicateKeys.length} duplicate citation key(s) were given unique suffixes (${result.duplicateKeys.join(', ')}).`
      : '';
    showStorageMessage(`Exported ${result.count} citation(s).${warning}`);
  } catch (error) {
    showStorageMessage(`Could not export citations: ${String(error)}`);
  } finally {
    busyStorage = false;
    renderSavedRecords();
  }
});

void refreshSavedRecords().catch((error: unknown) => {
  showStorageMessage(`Could not read saved citations: ${String(error)}`);
});
