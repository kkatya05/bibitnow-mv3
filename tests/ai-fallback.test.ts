// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { Metadata } from '../src/core/types';
import { extractWithAiFallback } from '../src/ai/fallback';

const incomplete: Metadata = {
  title: 'Paper title',
  authors: [],
  url: 'https://example.org/paper',
};

const aiResponse = {
  title: 'AI title should not overwrite page title',
  authors: ['Ada Lovelace'],
  year: 2024,
  journal: 'Recovered Journal',
  booktitle: null,
  volume: null,
  issue: null,
  pages: null,
  publisher: null,
  doi: '10.1234/ai-recovered',
  url: 'https://example.org/paper',
  type: 'article',
};

function installChromeMock(options: {
  aiEnabled: boolean;
  apiKey?: string;
  permission?: boolean;
}): void {
  const settingsKey = 'bibitnow.settings.v1';
  const formatKey = 'bibitnow.popup.format';
  const localGet = vi.fn(async (keys: string | string[]) => {
    if (typeof keys === 'string') {
      return options.apiKey ? { [keys]: options.apiKey } : {};
    }
    return {
      [settingsKey]: { aiEnabled: options.aiEnabled, aiProvider: 'openai' },
      [formatKey]: 'bibtex',
    };
  });

  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      storage: { local: { get: localGet } },
      permissions: {
        contains: vi.fn().mockResolvedValue(options.permission ?? true),
      },
    },
  });
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        output: [
          {
            type: 'message',
            content: [{ type: 'output_text', text: JSON.stringify(aiResponse) }],
          },
        ],
      }),
    } as Response),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, 'chrome');
});

describe('AI fallback pipeline', () => {
  it('does not call AI when ordinary extraction is sufficiently complete', async () => {
    installChromeMock({ aiEnabled: true, apiKey: 'key' });
    const complete: Metadata = {
      title: 'Paper',
      authors: ['Ada Lovelace'],
      year: 2024,
      journal: 'Journal',
      doi: '10.1234/test',
    };
    const fetchMock = vi.mocked(fetch);

    const result = await extractWithAiFallback(
      complete,
      '<body>Article content</body>',
    );

    expect(result.status).toBe('not-needed');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps conventional metadata when AI is disabled or key is missing', async () => {
    installChromeMock({ aiEnabled: false });
    const disabled = await extractWithAiFallback(
      incomplete,
      '<body>Article content</body>',
    );
    expect(disabled.status).toBe('disabled');

    installChromeMock({ aiEnabled: true });
    const missingKey = await extractWithAiFallback(
      incomplete,
      '<body>Article content</body>',
    );
    expect(missingKey.status).toBe('missing-key');
  });

  it('runs AI only with key and host permission, then fills missing fields', async () => {
    installChromeMock({ aiEnabled: true, apiKey: 'test-key', permission: true });

    const result = await extractWithAiFallback(
      incomplete,
      '<html><body><nav>Menu</nav><main>Title Paper. Author Ada Lovelace. Year 2024.</main></body></html>',
    );

    expect(result.status).toBe('used');
    expect(result.metadata.title).toBe('Paper title');
    expect(result.metadata.authors).toEqual(['Ada Lovelace']);
    expect(result.metadata.doi).toBe('10.1234/ai-recovered');
    expect(result.addedFields).toContain('doi');

    const fetchCalls = (fetch as unknown as {
      mock: { calls: Array<[RequestInfo | URL, RequestInit?]> };
    }).mock.calls;
    const requestBody = JSON.parse(String(fetchCalls[0][1]?.body)) as {
      input: string;
    };
    expect(requestBody.input).not.toContain('Menu');
    expect(requestBody.input).not.toContain('example.org');
  });

  it('does not call a provider without optional host permission', async () => {
    installChromeMock({ aiEnabled: true, apiKey: 'test-key', permission: false });

    const result = await extractWithAiFallback(
      incomplete,
      '<body>Article content</body>',
    );

    expect(result.status).toBe('permission-required');
    expect(fetch).not.toHaveBeenCalled();
  });
});
