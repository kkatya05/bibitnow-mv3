import './style.css';
import {
  DEFAULT_SETTINGS,
  readSettings,
  writeSettings,
  hasStoredApiKey,
  storeApiKey,
  removeApiKey,
  type AiProvider,
  type ExtensionSettings,
} from '../core/settings';
import { CITATION_FORMATS, type CitationFormat } from '../popup/citation-formats';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Settings mount point missing');

app.innerHTML = `
  <header class="masthead">
    <div><span class="logo">B</span><span class="brand">BibItNow!</span></div>
    <span class="subtitle">Extension settings</span>
  </header>

  <section class="panel">
    <div class="section-title">
      <h1>Citation preferences</h1>
      <p>Choose your default format for previews and downloads.</p>
    </div>

    <label class="field-label" for="export-format">Default citation format</label>
    <select id="export-format" name="exportFormat">
      ${CITATION_FORMATS.map(({ id, label }) => `<option value="${id}">${label}</option>`).join('')}
    </select>

    <p class="hint">
      The popup also remembers changes made directly in its format selector.
    </p>
  </section>

  <section class="panel">
    <div class="section-title">
      <h2>Crossref metadata enrichment</h2>
      <p>
        Automatically complete citation metadata using the article DOI.
      </p>
    </div>

    <label class="switch-row" for="crossref-enabled">
      <span>
        <strong>Enable Crossref</strong>
        <small>
          Fills missing citation fields using DOI metadata from Crossref.
        </small>
      </span>
      <input id="crossref-enabled" type="checkbox" />
    </label>

    <p class="hint">
      Crossref runs only when a DOI is available. Existing extracted values
      are preserved; errors do not stop citation extraction.
    </p>
  </section>

  <section class="panel">
    <div class="section-title">
      <div class="title-row">
        <h2>AI-assisted extraction</h2>
        <span class="coming-soon">Optional external AI</span>
      </div>
      <p>
        When enabled, AI is called only if ordinary extraction is incomplete.
        Cleaned page text (up to 5,000 characters) is sent to your selected
        provider. Do not enable this if you do not want page text shared externally.
      </p>
    </div>

    <label class="switch-row" for="ai-enabled">
      <span>
        <strong>Enable AI fallback</strong>
        <small>
          Sends up to 5,000 characters of cleaned page text to the selected
          AI provider to recover missing citation fields
        </small>
      </span>
      <input id="ai-enabled" type="checkbox" />
    </label>

    <label class="field-label" for="ai-provider">AI provider</label>
    <select id="ai-provider" name="provider">
      <option value="openai">OpenAI (API)</option>
      <option value="anthropic">Anthropic (API)</option>
    </select>

    <div class="key-heading">
      <label class="field-label" for="api-key">API key</label>
      <span id="key-state">Checking…</span>
    </div>

    <div class="key-row">
      <input
        id="api-key"
        type="password"
        autocomplete="off"
        spellcheck="false"
        placeholder="Paste a new API key"
      />
      <button id="save-key" type="button" class="secondary">Save key</button>
      <button id="remove-key" type="button" class="danger">Remove key</button>
    </div>

    <p class="warning">
      Security notice: a key saved in chrome.storage.local is local to this
      Chrome profile but is not encrypted or protected like a password vault.
      Avoid shared or untrusted computers. Never put keys in your repository.
      No key is ever sent by this settings page.
    </p>

    <p class="hint">
      Enabling AI fallback is your opt-in to transmit cleaned page text to the
      selected provider. Your API key is sent only to that provider and is
      never sent to Crossref. Page text and keys are not written to extension logs.
    </p>
  </section>

  <div class="footer-row">
    <button id="save-settings" type="button">Save preferences</button>
    <button id="reset-settings" type="button" class="secondary">
      Reset preferences
    </button>
    <p id="feedback" role="status" aria-live="polite"></p>
  </div>
`;

const format = document.querySelector<HTMLSelectElement>('#export-format');
const enabled = document.querySelector<HTMLInputElement>('#ai-enabled');
const crossrefEnabled =
  document.querySelector<HTMLInputElement>('#crossref-enabled');
const provider = document.querySelector<HTMLSelectElement>('#ai-provider');
const keyInput = document.querySelector<HTMLInputElement>('#api-key');
const keyState = document.querySelector<HTMLElement>('#key-state');
const saveKey = document.querySelector<HTMLButtonElement>('#save-key');
const removeKey = document.querySelector<HTMLButtonElement>('#remove-key');
const save = document.querySelector<HTMLButtonElement>('#save-settings');
const reset = document.querySelector<HTMLButtonElement>('#reset-settings');
const feedback = document.querySelector<HTMLElement>('#feedback');

if (
  !format ||
  !enabled ||
  !crossrefEnabled ||
  !provider ||
  !keyInput ||
  !keyState ||
  !saveKey ||
  !removeKey ||
  !save ||
  !reset ||
  !feedback
) {
  throw new Error('Settings controls are missing');
}

function showFeedback(message: string, isError = false): void {
  if (!feedback) return;

  feedback.textContent = message;
  feedback.classList.toggle('error', isError);
}

function showPreferences(settings: ExtensionSettings): void {
  if (!enabled || !crossrefEnabled || !provider || !format) return;

  enabled.checked = settings.aiEnabled;
  crossrefEnabled.checked = settings.crossrefEnabled;
  provider.value = settings.aiProvider;
  format.value = settings.exportFormat;
}

function readForm(): ExtensionSettings {
  if (!enabled || !crossrefEnabled || !provider || !format) {
    return DEFAULT_SETTINGS;
  }

  return {
    aiEnabled: enabled.checked,
    crossrefEnabled: crossrefEnabled.checked,
    aiProvider: provider.value as AiProvider,
    exportFormat: format.value as CitationFormat,
  };
}

async function refreshKeyState(): Promise<void> {
  const hasKey = await hasStoredApiKey();

  if (keyState && removeKey) {
    keyState.textContent = hasKey
      ? 'Key saved locally (hidden)'
      : 'No key saved';

    removeKey.disabled = !hasKey;
  }
}

async function initialize(): Promise<void> {
  try {
    showPreferences(await readSettings());
    await refreshKeyState();
  } catch (error) {
    showFeedback(`Could not load preferences: ${String(error)}`, true);

    if (keyState) keyState.textContent = 'Unavailable';
  }
}

save.addEventListener('click', async () => {
  try {
    await writeSettings(readForm());

    showFeedback(
      'Preferences saved. Crossref will run automatically when enabled and a DOI is found.',
    );
  } catch (error) {
    showFeedback(`Could not save preferences: ${String(error)}`, true);
  }
});

reset.addEventListener('click', async () => {
  try {
    await writeSettings(DEFAULT_SETTINGS);
    showPreferences(DEFAULT_SETTINGS);

    showFeedback(
      'Preferences reset. Crossref is enabled by default. Stored API key was kept; remove it separately if needed.',
    );
  } catch (error) {
    showFeedback(`Could not reset preferences: ${String(error)}`, true);
  }
});

saveKey.addEventListener('click', async () => {
  if (!keyInput) return;

  try {
    await storeApiKey(keyInput.value);
    keyInput.value = '';
    await refreshKeyState();

    showFeedback(
      'API key saved locally. AI fallback is ready. Enable it and save preferences to use it for incomplete citations.',
    );
  } catch (error) {
    showFeedback(`Could not save API key: ${String(error)}`, true);
  }
});

removeKey.addEventListener('click', async () => {
  try {
    await removeApiKey();

    if (keyInput) keyInput.value = '';

    await refreshKeyState();
    showFeedback('Stored API key removed.');
  } catch (error) {
    showFeedback(`Could not remove API key: ${String(error)}`, true);
  }
});

void initialize();
