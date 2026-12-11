import './style.css';
import { makeDemoMetadata, metadataFields, type PopupState } from './model';
import { CAPTURE_REQUEST, isCaptureResponse } from '../content/messages';
import { extractFromHtml } from '../core/extractors';
import {
  CITATION_FORMATS,
  formatCitation,
  citationExtension,
  incompleteFields,
  type CitationFormat,
} from './citation-formats';
import {
  listRecords,
  saveRecord,
  deleteRecord,
  type SavedRecord,
} from '../core/storage';
import { buildBibExport } from '../core/bib-export';
import type { Metadata } from '../core/types';
import { readSettings, readStoredApiKey } from '../core/settings';
import { getAiFallbackMissingTargets, runAiFallback } from '../ai/service';
import { enrichWithCrossref } from '../core/crossref';

const TEST_DOI = '10.1038/nature12373';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Popup mount point missing');

app.innerHTML = `
  <header class="topbar">
    <div>
      <span class="brand-mark">B</span>
      <span class="brand-name">BibItNow!</span>
      <p>Citations from the current page</p>
    </div>
    <div class="topbar-actions">
      <button id="inspect" type="button" class="secondary icon-action"
        title="Refresh citation">↻ Refresh</button>
      <button id="open-settings" type="button" class="secondary icon-action"
        title="Open settings" aria-label="Open settings">⚙ Settings</button>
    </div>
  </header>

  <section id="status" role="status" aria-live="polite"></section>

  <section class="citation-workspace" aria-label="Current citation">
    <div class="format-heading">
      <label for="citation-format">Citation format</label>
      <select id="citation-format" aria-label="Citation format">
        <option value="bibtex">BibTeX</option>
        <option value="ris">RIS</option>
        <option value="endnote">EndNote</option>
      </select>
    </div>

    <div class="primary-actions">
      <button id="copy-citation" type="button" disabled>Copy citation</button>
      <button id="download-citation" type="button" class="secondary" disabled>
        Download file
      </button>
    </div>

    <details id="metadata-details" class="disclosure">
      <summary>Metadata fields and citation preview</summary>
      <section id="details" aria-label="Citation fields"></section>
    </details>

    <div class="source-actions">
      <a id="source-link" hidden target="_blank" rel="noopener noreferrer">
        Open canonical source
      </a>
      <a id="scholar-link" hidden target="_blank" rel="noopener noreferrer">
        Search Google Scholar
      </a>
    </div>
  </section>

  <section id="saved" aria-label="Saved citations">
    <div class="saved-header">
      <h2>Saved citations <span id="record-count">(0)</span></h2>
      <button id="save" type="button" class="secondary" disabled>
        + Save current
      </button>
    </div>

    <p id="storage-message" role="status"></p>
    <ul id="record-list"></ul>

    <button id="export" type="button" class="secondary" disabled>
      Download saved .bib
    </button>
  </section>

  <details class="dev-tools" id="developer-tools" hidden>
    <summary>Developer testing</summary>
    <div class="actions">
      <button id="demo" class="secondary" type="button">
        Show sample citation
      </button>
      <button id="crossref-test" class="secondary" type="button">
        Test Crossref with DOI only
      </button>
      <button id="error" class="secondary" type="button">
        Preview error state
      </button>
    </div>
  </details>

  <footer>
    Metadata is extracted locally. Review missing fields before citing.
  </footer>
`;

const status = document.querySelector<HTMLElement>('#status');
const details = document.querySelector<HTMLElement>('#details');
const demoButton = document.querySelector<HTMLButtonElement>('#demo');
const inspectButton = document.querySelector<HTMLButtonElement>('#inspect');
const settingsButton = document.querySelector<HTMLButtonElement>('#open-settings');
const errorButton = document.querySelector<HTMLButtonElement>('#error');
const crossrefTestButton =
  document.querySelector<HTMLButtonElement>('#crossref-test');

if (
  !status ||
  !details ||
  !demoButton ||
  !inspectButton ||
  !errorButton ||
  !crossrefTestButton
) {
  throw new Error('Popup controls are missing');
}

const saveButton = document.querySelector<HTMLButtonElement>('#save');
const exportButton = document.querySelector<HTMLButtonElement>('#export');
const recordList = document.querySelector<HTMLUListElement>('#record-list');
const countLabel = document.querySelector<HTMLElement>('#record-count');
const storageMessage = document.querySelector<HTMLElement>('#storage-message');

if (
  !saveButton ||
  !exportButton ||
  !recordList ||
  !countLabel ||
  !storageMessage
) {
  throw new Error('Citation storage controls are missing');
}

const controls = [
  demoButton,
  inspectButton,
  errorButton,
  crossrefTestButton,
];

const formatSelect = document.querySelector<HTMLSelectElement>(
  '#citation-format',
);
const copyButton = document.querySelector<HTMLButtonElement>('#copy-citation');
const downloadButton = document.querySelector<HTMLButtonElement>(
  '#download-citation',
);
const sourceLink = document.querySelector<HTMLAnchorElement>('#source-link');
const scholarLink = document.querySelector<HTMLAnchorElement>('#scholar-link');

if (
  !formatSelect ||
  !copyButton ||
  !downloadButton ||
  !sourceLink ||
  !scholarLink
) {
  throw new Error('Citation format controls are missing');
}

const formatStorageKey = 'bibitnow.popup.format';
const developerModeStorageKey = 'bibitnow.developerMode.enabled';
let developerModeEnabled = false;

async function initializeDeveloperMode(): Promise<void> {
  try {
    const stored = await chrome.storage.local.get(developerModeStorageKey);
    developerModeEnabled = stored[developerModeStorageKey] === true;
    const developerTools = document.querySelector<HTMLElement>('#developer-tools');
    if (developerTools) developerTools.hidden = !developerModeEnabled;
  } catch {
    developerModeEnabled = false;
  }
}

let selectedFormat: CitationFormat = 'bibtex';
let previewText = '';

let displayedMetadata: Metadata | null = null;
let activePageUrl = '';
let savedRecords: SavedRecord[] = [];
let busyStorage = false;

function updatePreviewActions(): void {
  const enabled = !!displayedMetadata?.title.trim();

  if (copyButton) copyButton.disabled = !enabled;
  if (downloadButton) downloadButton.disabled = !enabled;

  if (sourceLink && scholarLink) {
    const url = displayedMetadata?.url?.trim();
    let sourceUrl: URL | null = null;

    try {
      if (url) {
        const candidate = new URL(url);

        if (
          candidate.protocol === 'https:' ||
          candidate.protocol === 'http:'
        ) {
          sourceUrl = candidate;
        }
      }
    } catch {
      // Invalid page URLs are not navigable.
    }

    const normalizePageUrl = (value: string): string => {
      try {
        const normalized = new URL(value);
        normalized.hash = '';
        if (normalized.pathname.length > 1 && normalized.pathname.endsWith('/')) normalized.pathname = normalized.pathname.slice(0, -1);
        return normalized.href;
      } catch {
        return value;
      }
    };
    // The active page is already open. Offer this link only when metadata
    // points to a different canonical/source URL (for example an abstract page).
    sourceLink.hidden = !sourceUrl || !activePageUrl ||
      normalizePageUrl(sourceUrl.href) === normalizePageUrl(activePageUrl);

    if (sourceUrl) sourceLink.href = sourceUrl.href;

    scholarLink.hidden = !enabled;

    if (enabled) {
      scholarLink.href =
        'https://scholar.google.com/scholar?q=' +
        encodeURIComponent(displayedMetadata?.title ?? '');
    }
  }
}

function showStorageMessage(message: string): void {
  if (storageMessage) storageMessage.textContent = message;
}

function updateStorageControls(): void {
  if (saveButton) {
    saveButton.disabled =
      busyStorage || !displayedMetadata?.title.trim();
  }

  if (exportButton) {
    exportButton.disabled = busyStorage || savedRecords.length === 0;
  }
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

    remove.setAttribute(
      'aria-label',
      `Delete ${record.metadata.title}`,
    );

    remove.addEventListener('click', () => {
      void removeSavedRecord(record.id);
    });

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
  previewText = '';

  for (const button of controls) {
    button.disabled = state.status === 'loading';
  }

  displayedMetadata =
    state.status === 'result' ? state.metadata : null;

  updateStorageControls();
  updatePreviewActions();

  const heading = document.createElement('strong');
  const message = document.createElement('p');

  if (state.status === 'idle') {
    heading.textContent = 'Ready';
    message.textContent =
      'Choose an action to preview the popup states.';
  } else if (state.status === 'loading') {
    heading.textContent = 'Loading…';
    message.textContent = state.message;
  } else if (state.status === 'error') {
    heading.textContent = 'Error';
    message.textContent = state.message;
    status.classList.add('error');
  } else {
    heading.textContent = 'Result';

    message.textContent =
      state.source === 'demo'
        ? 'Demo data — not extracted from a real article.'
        : 'Extracted from page metadata. AI fallback may have completed missing fields; check the result before use.';

    const list = document.createElement('dl');

    for (const field of metadataFields(state.metadata)) {
      const label = document.createElement('dt');
      label.textContent = field.label;

      const value = document.createElement('dd');
      value.textContent = field.value || '—';

      list.append(label, value);
    }

    const missing = incompleteFields(state.metadata);

    if (missing.length) {
      const warning = document.createElement('p');
      warning.className = 'metadata-warning';
      warning.textContent =
        `Incomplete metadata: ${missing.join(', ')}. Verify before saving or exporting.`;

      details.append(warning);
    }

    const previewLabel = document.createElement('h3');

    previewLabel.textContent =
      `${CITATION_FORMATS.find((format) => format.id === selectedFormat)?.label ?? 'BibTeX'} preview`;

    const preview = document.createElement('pre');
    preview.id = 'citation-preview';

    previewText = formatCitation(state.metadata, selectedFormat);
    preview.textContent = previewText;

    details.append(list, previewLabel, preview);

    if (captureInfo && developerModeEnabled) {
      const debug = document.createElement('details');
      debug.className = 'debug-info';
      const summary = document.createElement('summary');
      summary.textContent = 'Debug details';
      const info = document.createElement('p');
      info.textContent = captureInfo;
      debug.append(summary, info);
      details.append(debug);
    }
  }

  if (state.status !== 'error') {
    status.classList.remove('error');
  }

  status.append(heading, message);
}

function nextRequest(): number {
  requestId += 1;
  return requestId;
}

function formatCrossrefReport(
  filled: string[],
  conflicts: Array<{ field: string }>,
): string {
  const filledText = filled.length
    ? `Crossref filled: ${filled.join(', ')}.`
    : 'Crossref did not need to fill any fields.';

  const conflictText = conflicts.length
    ? ` Conflicts detected: ${conflicts.map((item) => item.field).join(', ')}. Existing values were preserved.`
    : '';

  return `${filledText}${conflictText}`;
}

/**
 * Automatically enrich extracted page metadata if Crossref is enabled
 * and the extractor found a DOI.
 *
 * On failure, return the original metadata without interrupting capture.
 */
async function enrichPageMetadata(
  extracted: Metadata,
): Promise<{ metadata: Metadata; info: string }> {
  const settings = await readSettings();

  if (!settings.crossrefEnabled) {
    return {
      metadata: extracted,
      info: 'Crossref is disabled in Settings.',
    };
  }

  if (!extracted.doi?.trim()) {
    return {
      metadata: extracted,
      info: 'Crossref skipped: no DOI was found on the page.',
    };
  }

  const result = await enrichWithCrossref(extracted, extracted.doi);

  if (!result.ok) {
    return {
      metadata: extracted,
      info: `Crossref could not enrich this citation: ${result.error.message}. Original metadata retained.`,
    };
  }

  return {
    metadata: result.metadata,
    info: formatCrossrefReport(
      result.report.filled,
      result.report.conflicts,
    ),
  };
}

/**
 * Recover missing required citation fields with AI only when the feature is
 * enabled. The captured page is reduced to a bounded text excerpt before it
 * is sent; all original non-empty fields remain authoritative.
 */
async function applyAiFallback(
  metadata: Metadata,
  snapshot: { html: string; title: string; url: string; metadataHtml?: string; metadataUrl?: string },
): Promise<{ metadata: Metadata; info: string }> {
  const settings = await readSettings();

  if (!settings.aiEnabled) {
    return { metadata, info: 'AI fallback is disabled in Settings; no AI request was sent.' };
  }

  const missing = getAiFallbackMissingTargets(metadata);
  if (!missing.length) {
    return {
      metadata,
      info:
        'AI fallback skipped: the bibliographic fields requested by the current fallback policy are already present. ' +
        'Use Test API connection in Settings to verify the saved key independently.',
    };
  }

  const apiKey = await readStoredApiKey();
  if (!apiKey) {
    return {
      metadata,
      info: 'AI fallback skipped: save an API key in Settings. Original metadata retained.',
    };
  }

  const result = await runAiFallback(
    {
      html: snapshot.metadataHtml ?? snapshot.html,
      pageTitle: snapshot.title,
      pageUrl: snapshot.metadataUrl ?? snapshot.url,
      metadata,
    },
    { provider: settings.aiProvider, apiKey },
  );

  const providerName = settings.aiProvider === 'openai' ? 'OpenAI' : 'Anthropic';
  const filled = result.filledFields.length
    ? `AI fallback (${providerName}) filled: ${result.filledFields.join(', ')}.`
    : `AI fallback (${providerName}) did not find additional supported metadata.`;
  const warnings = result.warnings.length ? ` ${result.warnings.join(' ')}` : '';

  return { metadata: result.metadata, info: `${filled}${warnings} Review AI-assisted fields before citing.` };
}

demoButton.addEventListener('click', () => {
  const current = nextRequest();

  render({
    status: 'loading',
    message: 'Preparing sample citation…',
  });

  queueMicrotask(() => {
    if (current === requestId) {
      render({
        status: 'result',
        metadata: makeDemoMetadata(),
        source: 'demo',
      });
    }
  });
});

/**
 * Developer test:
 * starts with only a DOI and empty citation fields.
 * Crossref should supply the missing metadata.
 */
crossrefTestButton.addEventListener('click', async () => {
  const current = nextRequest();

  render({
    status: 'loading',
    message: `Testing Crossref using DOI ${TEST_DOI}…`,
  });

  try {
    const doiOnlyMetadata: Metadata = {
      title: '',
      authors: [],
      doi: TEST_DOI,
      url: `https://doi.org/${TEST_DOI}`,
    };

    const result = await enrichWithCrossref(
      doiOnlyMetadata,
      TEST_DOI,
    );

    if (current !== requestId) return;

    if (!result.ok) {
      render({
        status: 'error',
        message: `Crossref DOI-only test failed: ${result.error.message}`,
      });

      return;
    }

    render(
      {
        status: 'result',
        metadata: result.metadata,
        source: 'page',
      },
      `DOI-only test passed. ${formatCrossrefReport(
        result.report.filled,
        result.report.conflicts,
      )}`,
    );
  } catch (error) {
    if (current !== requestId) return;

    render({
      status: 'error',
      message:
        error instanceof Error ? error.message : String(error),
    });
  }
});

inspectButton.addEventListener('click', async () => {
  const current = nextRequest();

  render({
    status: 'loading',
    message: 'Reading page HTML through the service worker…',
  });

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (tab?.id === undefined) {
      throw new Error('No active tab is available.');
    }
    activePageUrl = tab.url ?? '';

    const response: unknown = await chrome.runtime.sendMessage({
      type: CAPTURE_REQUEST,
      requestId: `capture-${Date.now()}-${current}`,
      tabId: tab.id,
    });

    if (current !== requestId) return;

    if (!isCaptureResponse(response)) {
      throw new Error('Invalid response from the service worker.');
    }

    if (!response.ok) throw new Error(response.error);

    const snapshot = response.snapshot;

    const extracted = extractFromHtml(
      snapshot.metadataHtml ?? snapshot.html,
      snapshot.metadataUrl ?? snapshot.url,
    );

    // Keep the popup responsive while Crossref is being queried.
    render({
      status: 'loading',
      message: extracted.doi
        ? 'Citation extracted. Checking Crossref metadata…'
        : 'Citation extracted. No DOI found; skipping Crossref…',
    });

    let metadata = extracted;
    let crossrefInfo = '';

    try {
      const enriched = await enrichPageMetadata(extracted);

      metadata = enriched.metadata;
      crossrefInfo = enriched.info;
    } catch (error) {
      // A settings or Crossref failure must not discard the extraction.
      crossrefInfo =
        `Crossref could not run: ${String(error)}. Original metadata retained.`;
    }

    if (current !== requestId) return;

    let aiInfo = '';
    try {
      const aiSettings = await readSettings();
      const aiMissingTargets = getAiFallbackMissingTargets(metadata);
      if (aiSettings.aiEnabled && aiMissingTargets.length) {
        render({
          status: 'loading',
          message: `Missing metadata (${aiMissingTargets.join(', ')}). Recovering with ${aiSettings.aiProvider === 'openai' ? 'OpenAI' : 'Anthropic'}…`,
        });
      }

      const doiBeforeAi = metadata.doi;
      const aiResult = await applyAiFallback(metadata, snapshot);
      metadata = aiResult.metadata;
      aiInfo = aiResult.info;

      // If AI recovered a DOI that the deterministic parser missed, allow
      // Crossref to fill remaining fields without overwriting existing values.
      if (!doiBeforeAi && metadata.doi) {
        const latestSettings = await readSettings();
        if (latestSettings.crossrefEnabled) {
          render({
            status: 'loading',
            message: 'AI recovered a DOI. Checking Crossref for remaining metadata…',
          });
          const crossrefAfterAi = await enrichWithCrossref(metadata, metadata.doi);
          if (crossrefAfterAi.ok) {
            metadata = crossrefAfterAi.metadata;
            aiInfo += ` Crossref after AI DOI: ${formatCrossrefReport(
              crossrefAfterAi.report.filled,
              crossrefAfterAi.report.conflicts,
            )}`;
          } else {
            aiInfo += ` Crossref could not verify the AI-recovered DOI: ${crossrefAfterAi.error.message}.`;
          }
        }
      }
    } catch (error) {
      // AI is an optional fallback: provider errors never discard the parsed data.
      aiInfo = `AI fallback could not run: ${error instanceof Error ? error.message : String(error)}. Original metadata retained.`;
    }

    if (current !== requestId) return;

    const captureInfo =
      `HTML captured: ${snapshot.html.length} characters` +
      `${snapshot.truncated ? ' (truncated)' : ''}.` +
      (snapshot.metadataHtml
        ? ' Citation metadata read from the arXiv abstract page.'
        : '') +
      ` ${crossrefInfo} ${aiInfo}`;

    render(
      {
        status: 'result',
        metadata,
        source: 'page',
      },
      captureInfo,
    );
  } catch (error) {
    if (current === requestId) {
      render({
        status: 'error',
        message:
          error instanceof Error ? error.message : String(error),
      });
    }
  }
});

errorButton.addEventListener('click', () => {
  nextRequest();

  render({
    status: 'error',
    message: 'Demo error: this shows how failures will appear.',
  });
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

    const blob = new Blob([result.content], {
      type: 'application/x-bibtex;charset=utf-8',
    });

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

    showStorageMessage(
      `Exported ${result.count} citation(s).${warning}`,
    );
  } catch (error) {
    showStorageMessage(`Could not export citations: ${String(error)}`);
  } finally {
    busyStorage = false;
    renderSavedRecords();
  }
});

void initializeDeveloperMode();

void refreshSavedRecords().catch((error: unknown) => {
  showStorageMessage(`Could not read saved citations: ${String(error)}`);
});

formatSelect.addEventListener('change', () => {
  const format = formatSelect.value;

  if (
    format !== 'bibtex' &&
    format !== 'ris' &&
    format !== 'endnote'
  ) {
    return;
  }

  selectedFormat = format;

  void chrome.storage.local.set({
    [formatStorageKey]: format,
  });

  if (displayedMetadata) {
    const preview = document.querySelector<HTMLElement>(
      '#citation-preview',
    );

    if (preview) {
      previewText = formatCitation(
        displayedMetadata,
        selectedFormat,
      );

      preview.textContent = previewText;
    }

    const label = document.querySelector<HTMLElement>(
      '#details h3',
    );

    if (label) {
      label.textContent =
        `${CITATION_FORMATS.find((item) => item.id === format)?.label ?? 'BibTeX'} preview`;
    }
  }
});

copyButton.addEventListener('click', async () => {
  if (!previewText) return;

  try {
    await navigator.clipboard.writeText(previewText);
    showStorageMessage('Citation copied to clipboard.');
  } catch (error) {
    showStorageMessage(`Could not copy citation: ${String(error)}`);
  }
});

downloadButton.addEventListener('click', () => {
  if (!previewText) return;

  const extension = citationExtension(selectedFormat);
  const mime =
    selectedFormat === 'bibtex'
      ? 'application/x-bibtex'
      : 'text/plain';

  const blob = new Blob([previewText], {
    type: mime + ';charset=utf-8',
  });

  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = 'citation.' + extension;

    document.body.append(anchor);
    anchor.click();
    anchor.remove();

    showStorageMessage(
      'Citation download started (' + extension + ').',
    );
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
});

void chrome.storage.local
  .get(formatStorageKey)
  .then((prefs) => {
    const format: unknown = prefs[formatStorageKey];

    if (
      format === 'bibtex' ||
      format === 'ris' ||
      format === 'endnote'
    ) {
      selectedFormat = format;
      formatSelect.value = format;
    }
  })
  .catch(() => {
    // Default to BibTeX if settings cannot be read.
  })
  .finally(() => {
    // Open the extension and immediately inspect the active page.
    inspectButton.click();
  });

settingsButton?.addEventListener('click', () => {
  void chrome.runtime.openOptionsPage().catch((error: unknown) => {
    showStorageMessage(
      `Could not open settings: ${String(error)}`,
    );
  });
});
