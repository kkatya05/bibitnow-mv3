import './style.css';
import {
  DEFAULT_SETTINGS,
  readSettings,
  writeSettings,
  hasStoredApiKey,
  storeApiKey,
  readStoredApiKey,
  removeApiKey,
  type AiProvider,
  type ExtensionSettings,
} from '../core/settings';
import { CITATION_FORMATS, type CitationFormat } from '../popup/citation-formats';
import { testAiProviderConnection } from '../ai/service';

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
      <h2>Developer tools</h2>
      <p>Show internal test actions and diagnostic details in the popup.</p>
    </div>
    <label class="switch-row" for="developer-mode-enabled">
      <span>
        <strong>Enable developer testing</strong>
        <small>Reveals test buttons and debug information. Disabled by default.</small>
      </span>
      <input id="developer-mode-enabled" type="checkbox" />
    </label>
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
        <span class="optional-tag">Optional</span>
      </div>
      <p>
        Recover missing bibliographic information after normal extraction and
        Crossref enrichment. AI does not replace existing values.
      </p>
    </div>

    <label class="switch-row" for="ai-enabled">
      <span>
        <strong>Enable AI fallback</strong>
        <small>
          When enabled, a short page-text excerpt (up to 12,000 characters),
          page URL, page title and extracted metadata are sent when title,
          authors or year are missing, or when DOI/publication venue is absent
          (publisher for books).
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
      <button id="test-ai" type="button" class="secondary">Test API connection</button>
    </div>
    <p class="hint">
      The connection test sends a small synthetic request (not the active page)
      and may incur a small provider API charge.
    </p>

    <p class="warning">
      Security notice: a key saved in chrome.storage.local is not encrypted.
      The browser extension sends it directly to the selected provider, so anyone
      with access to this browser profile or its extension tools may retrieve it.
      Use a dedicated API key with spending limits; a server-side proxy is safer
      for public distribution. Never put keys in your repository.
    </p>

    <p class="hint">
      Enabling AI fallback is your opt-in to this transfer. The extension sends
      only a cleaned text excerpt and extracted citation metadata, not the raw HTML.
      Requests are made from the extension popup; the page's scripts are not sent.
      Provider API usage may incur charges under your provider account.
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
const developerMode =
  document.querySelector<HTMLInputElement>('#developer-mode-enabled');
const DEVELOPER_MODE_KEY = 'bibitnow.developerMode.enabled';
const provider = document.querySelector<HTMLSelectElement>('#ai-provider');
const keyInput = document.querySelector<HTMLInputElement>('#api-key');
const keyState = document.querySelector<HTMLElement>('#key-state');
const saveKey = document.querySelector<HTMLButtonElement>('#save-key');
const removeKey = document.querySelector<HTMLButtonElement>('#remove-key');
const testAi = document.querySelector<HTMLButtonElement>('#test-ai');
const save = document.querySelector<HTMLButtonElement>('#save-settings');
const reset = document.querySelector<HTMLButtonElement>('#reset-settings');
const feedback = document.querySelector<HTMLElement>('#feedback');

if (
  !format ||
  !enabled ||
  !crossrefEnabled ||
  !developerMode ||
  !provider ||
  !keyInput ||
  !keyState ||
  !saveKey ||
  !removeKey ||
  !testAi ||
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
    const developerPrefs = await chrome.storage.local.get(DEVELOPER_MODE_KEY);
    if (developerMode) {
      developerMode.checked = developerPrefs[DEVELOPER_MODE_KEY] === true;
    }
    await refreshKeyState();
  } catch (error) {
    showFeedback(`Could not load preferences: ${String(error)}`, true);

    if (keyState) keyState.textContent = 'Unavailable';
  }
}

save.addEventListener('click', async () => {
  try {
    await writeSettings(readForm());
    await chrome.storage.local.set({ [DEVELOPER_MODE_KEY]: developerMode.checked });

    showFeedback(
      'Preferences saved. AI runs only when enabled and key bibliographic fields are missing.',
    );
  } catch (error) {
    showFeedback(`Could not save preferences: ${String(error)}`, true);
  }
});

reset.addEventListener('click', async () => {
  try {
    await writeSettings(DEFAULT_SETTINGS);
    developerMode.checked = false;
    await chrome.storage.local.set({ [DEVELOPER_MODE_KEY]: false });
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
      'API key saved locally. AI fallback is available when enabled and key bibliographic fields are missing.',
    );
  } catch (error) {
    showFeedback(`Could not save API key: ${String(error)}`, true);
  }
});


testAi.addEventListener('click', async () => {
  if (!provider || !keyInput || !testAi) return;

  const typedKey = keyInput.value.trim();
  testAi.disabled = true;
  showFeedback(
    'Sending a small connection-test request to the selected AI provider…',
  );

  try {
    const apiKey = typedKey || (await readStoredApiKey());
    if (!apiKey) {
      throw new Error(
        'No API key found. Paste a key and click Test API connection, or save it first.',
      );
    }

    const selectedProvider = provider.value as AiProvider;
    await testAiProviderConnection({ provider: selectedProvider, apiKey });

    const providerName =
      selectedProvider === 'openai' ? 'OpenAI' : 'Anthropic';
    showFeedback(
      `${providerName} API connection successful. The key, endpoint and model ` +
        `responded correctly. No page content was sent.` +
        (
          typedKey
            ? ' This typed key is not saved yet; click Save key to store it.'
            : ''
        ),
    );
  } catch (error) {
    showFeedback(
      `AI connection test failed: ${error instanceof Error ? error.message : String(error)}`,
      true,
    );
  } finally {
    testAi.disabled = false;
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
