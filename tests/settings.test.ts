
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  FORMAT_KEY,
  SETTINGS_KEY,
  API_KEY_STORAGE_KEY,
  parseSettings,
  readSettings,
  writeSettings,
  storeApiKey,
  hasStoredApiKey,
  readStoredApiKey,
  removeApiKey,
} from '../src/core/settings';

const data: Record<string, unknown> = {};

const local = {
  get: vi.fn(async (keys: string | string[]) => {
    const list = Array.isArray(keys) ? keys : [keys];

    return Object.fromEntries(
      list.map((key) => [key, data[key]]),
    );
  }),

  set: vi.fn(async (values: Record<string, unknown>) => {
    Object.assign(data, values);
  }),

  remove: vi.fn(async (key: string) => {
    delete data[key];
  }),
};

describe('extension options', () => {
  beforeEach(() => {
    for (const key of Object.keys(data)) {
      delete data[key];
    }

    vi.clearAllMocks();

    vi.stubGlobal('chrome', {
      storage: {
        local,
      },
    });
  });

  it('initializes with AI disabled, Crossref enabled and BibTeX default', () => {
    expect(parseSettings(undefined, undefined)).toEqual(
      DEFAULT_SETTINGS,
    );

    expect(DEFAULT_SETTINGS.crossrefEnabled).toBe(true);
  });

  it('defaults Crossref to enabled for old settings without the field', () => {
    expect(
      parseSettings(
        {
          aiEnabled: false,
          aiProvider: 'openai',
          exportFormat: 'bibtex',
        },
        undefined,
      ).crossrefEnabled,
    ).toBe(true);
  });

  it('keeps Crossref disabled when explicitly disabled', () => {
    expect(
      parseSettings(
        {
          crossrefEnabled: false,
        },
        undefined,
      ).crossrefEnabled,
    ).toBe(false);
  });

  it('rejects invalid provider and format values from storage', () => {
    expect(
      parseSettings(
        {
          aiEnabled: 'true',
          aiProvider: 'unknown',
          exportFormat: 'bad',
        },
        undefined,
      ),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it('supports valid provider and existing popup format preference', () => {
    expect(
      parseSettings(
        {
          aiEnabled: true,
          aiProvider: 'anthropic',
          exportFormat: 'bibtex',
          crossrefEnabled: false,
        },
        'ris',
      ),
    ).toEqual({
      aiEnabled: true,
      aiProvider: 'anthropic',
      exportFormat: 'ris',
      crossrefEnabled: false,
    });
  });

  it('persists preferences and synchronizes current popup format key', async () => {
    const prefs = {
      aiEnabled: true,
      aiProvider: 'openai' as const,
      exportFormat: 'endnote' as const,
      crossrefEnabled: false,
    };

    await writeSettings(prefs);

    expect(data[SETTINGS_KEY]).toEqual(prefs);
    expect(data[FORMAT_KEY]).toBe('endnote');

    await expect(readSettings()).resolves.toEqual(prefs);
  });

  it('stores, checks and deletes a local API key without exposing its value', async () => {
    await expect(hasStoredApiKey()).resolves.toBe(false);

    await storeApiKey(' secret-key ');

    expect(data[API_KEY_STORAGE_KEY]).toBe('secret-key');

    await expect(hasStoredApiKey()).resolves.toBe(true);
    await expect(readStoredApiKey()).resolves.toBe('secret-key');

    await removeApiKey();
    await expect(readStoredApiKey()).resolves.toBeUndefined();

    expect(data[API_KEY_STORAGE_KEY]).toBeUndefined();

    await expect(hasStoredApiKey()).resolves.toBe(false);
  });

  it('refuses to save a blank API key', async () => {
    await expect(storeApiKey('  ')).rejects.toThrow(
      'API key cannot be empty',
    );

    expect(local.set).not.toHaveBeenCalled();
  });
});
