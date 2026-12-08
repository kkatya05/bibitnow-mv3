import { describe, expect, it, vi } from 'vitest';
import { createOpenAiProvider } from '../src/ai/providers/openai';
import { createAnthropicProvider } from '../src/ai/providers/anthropic';
import type { AiExtractionContext } from '../src/ai/types';

const context: AiExtractionContext = {
  pageTitle: 'Example paper',
  pageUrl: 'https://example.org/paper',
  pageText: 'Jane Doe and John Smith. Published in 2024.',
  extracted: {
    title: 'Example paper',
    authors: [],
    url: 'https://example.org/paper',
    type: 'misc',
  },
};

const candidate = {
  title: 'Example paper',
  authors: ['Jane Doe', 'John Smith'],
  year: 2024,
  journal: null,
  booktitle: null,
  volume: null,
  issue: null,
  pages: null,
  publisher: null,
  doi: null,
  type: 'article',
  inferredFields: [],
};

describe('AI provider clients', () => {
  it('calls OpenAI Responses API with a strict JSON schema', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      output_text: JSON.stringify(candidate),
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const provider = createOpenAiProvider({
      apiKey: 'test-openai-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await expect(provider.extractMetadata(context)).resolves.toMatchObject({
      authors: ['Jane Doe', 'John Smith'],
      year: 2024,
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(String(request.body));
    expect(payload.model).toBe('gpt-6-luna');
    expect(payload.text.format.type).toBe('json_schema');
    expect(request.headers).toMatchObject({
      Authorization: 'Bearer test-openai-key',
    });
  });

  it('calls Anthropic Messages API with the browser extension header', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      content: [{ type: 'text', text: JSON.stringify(candidate) }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const provider = createAnthropicProvider({
      apiKey: 'test-anthropic-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await expect(provider.extractMetadata(context)).resolves.toMatchObject({
      authors: ['Jane Doe', 'John Smith'],
      year: 2024,
    });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(request.headers).toMatchObject({
      'x-api-key': 'test-anthropic-key',
      'anthropic-dangerous-direct-browser-access': 'true',
    });
  });

  it('returns a helpful error for provider authentication failures', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      error: { message: 'Invalid API key' },
    }), { status: 401, headers: { 'Content-Type': 'application/json' } }));

    const provider = createOpenAiProvider({
      apiKey: 'bad-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await expect(provider.extractMetadata(context)).rejects.toThrow(
      'OpenAI rejected the API key',
    );
  });
});
