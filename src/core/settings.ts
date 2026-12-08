
import type { CitationFormat } from '../popup/citation-formats';

export const SETTINGS_KEY = 'bibitnow.settings.v1';
export const FORMAT_KEY = 'bibitnow.popup.format';
export const API_KEY_STORAGE_KEY = 'bibitnow.ai.apiKey.v1';

export type AiProvider = 'openai' | 'anthropic';

export interface ExtensionSettings {
  aiEnabled: boolean;
  aiProvider: AiProvider;
  exportFormat: CitationFormat;
  crossrefEnabled: boolean;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  aiEnabled: false,
  aiProvider: 'openai',
  exportFormat: 'bibtex',
  crossrefEnabled: true,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validFormat(value: unknown): value is CitationFormat {
  return value === 'bibtex' || value === 'ris' || value === 'endnote';
}

export function validProvider(value: unknown): value is AiProvider {
  return value === 'openai' || value === 'anthropic';
}

/** Parse legacy and missing fields without trusting stored data. */
export function parseSettings(raw: unknown, popupFormat: unknown): ExtensionSettings {
  const values = isRecord(raw) ? raw : {};

  return {
    aiEnabled: values.aiEnabled === true,
    aiProvider: validProvider(values.aiProvider)
      ? values.aiProvider
      : DEFAULT_SETTINGS.aiProvider,
    exportFormat: validFormat(popupFormat)
      ? popupFormat
      : validFormat(values.exportFormat)
        ? values.exportFormat
        : DEFAULT_SETTINGS.exportFormat,

    // Crossref is enabled unless the user explicitly disabled it.
    crossrefEnabled: values.crossrefEnabled !== false,
  };
}

export async function readSettings(): Promise<ExtensionSettings> {
  const saved = await chrome.storage.local.get([SETTINGS_KEY, FORMAT_KEY]);

  return parseSettings(saved[SETTINGS_KEY], saved[FORMAT_KEY]);
}

/** Mirror the existing popup format key so both screens stay in sync. */
export async function writeSettings(settings: ExtensionSettings): Promise<void> {
  await chrome.storage.local.set({
    [SETTINGS_KEY]: settings,
    [FORMAT_KEY]: settings.exportFormat,
  });
}

/** Secret is local to this Chrome profile; it is NOT encrypted or a secure vault. */
export async function hasStoredApiKey(): Promise<boolean> {
  const result = await chrome.storage.local.get(API_KEY_STORAGE_KEY);

  return (
    typeof result[API_KEY_STORAGE_KEY] === 'string' &&
    result[API_KEY_STORAGE_KEY].trim().length > 0
  );
}

/** Read the saved key only for an explicitly enabled AI request. */
export async function readStoredApiKey(): Promise<string | undefined> {
  const result = await chrome.storage.local.get(API_KEY_STORAGE_KEY);
  const value = result[API_KEY_STORAGE_KEY];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/** Never log or prefill this value; send it only in the selected provider API authentication header. */
export async function storeApiKey(value: string): Promise<void> {
  const key = value.trim();

  if (!key) throw new Error('API key cannot be empty.');

  await chrome.storage.local.set({ [API_KEY_STORAGE_KEY]: key });
}

export async function removeApiKey(): Promise<void> {
  await chrome.storage.local.remove(API_KEY_STORAGE_KEY);
}
