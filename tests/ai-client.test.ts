import { describe, expect, it, vi } from 'vitest';
import {
  AiFallbackError,
  requestMetadataFromAi,
} from '../src/ai/ai-client';

const metadataJson = JSON.stringify({
  title: 'Research paper',
  authors: ['Ada Lovelace'],
  year: 2024,
  journal: 'Journal of Tests',
  booktitle: null,
  volume: null,
  issue: null,
  pages: null,
  publisher: null,
  doi: '10.1234/test',
  url: 'https://example.org/paper',
  type: 'article',
});

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AI provider client', () => {
  it('calls OpenAI Responses API and parses structured JSON', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        output: [
          {
            type: 'message',
            content: [{ type: 'output_text', text: metadataJson }],
          },
        ],
      }),
    );

    const result = await requestMetadataFromAi({
      provider: 'openai',
      apiKey: 'test-key',
      pageText: 'Paper text',
      fetchImpl,
    });

    expect(result.title).toBe('Research paper');
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe('https://api.openai.com/v1/responses');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer test-key' });
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.store).toBe(false);
    expect(body.model).toBeTruthy();
  });

  it('calls Anthropic Messages API and parses its text block', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ content: [{ type: 'text', text: metadataJson }] }),
    );

    const result = await requestMetadataFromAi({
      provider: 'anthropic',
      apiKey: 'test-key',
      pageText: 'Paper text',
      fetchImpl,
    });

    expect(result.doi).toBe('10.1234/test');
    expect(fetchImpl.mock.calls[0][1]?.headers).toMatchObject({
      'x-api-key': 'test-key',
    });
  });

  it('does not expose the provider response body when a request fails', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('secret details', { status: 401 }));

    await expect(
      requestMetadataFromAi({
        provider: 'openai',
        apiKey: 'test-key',
        pageText: 'Paper text',
        fetchImpl,
      }),
    ).rejects.toThrow('HTTP 401');
  });

  it('rejects malformed JSON and schema-invalid output', async () => {
    const malformedFetch = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        output: [
          {
            type: 'message',
            content: [{ type: 'output_text', text: '{bad json' }],
          },
        ],
      }),
    );

    await expect(
      requestMetadataFromAi({
        provider: 'openai',
        apiKey: 'test-key',
        pageText: 'Paper text',
        fetchImpl: malformedFetch,
      }),
    ).rejects.toBeInstanceOf(AiFallbackError);

    const invalidFetch = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        output: [
          {
            type: 'message',
            content: [
              {
                type: 'output_text',
                text: JSON.stringify({ ...JSON.parse(metadataJson), title: '' }),
              },
            ],
          },
        ],
      }),
    );

    await expect(
      requestMetadataFromAi({
        provider: 'openai',
        apiKey: 'test-key',
        pageText: 'Paper text',
        fetchImpl: invalidFetch,
      }),
    ).rejects.toThrow('non-empty title');
  });

  it('times out and handles missing API key', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    await expect(
      requestMetadataFromAi({
        provider: 'openai',
        apiKey: 'test-key',
        pageText: 'Paper text',
          timeoutMs: 1,
        fetchImpl,
      }),
    ).rejects.toThrow('timed out');

    await expect(
      requestMetadataFromAi({
        provider: 'openai',
        apiKey: ' ',
        pageText: 'Paper text',
        fetchImpl,
      }),
    ).rejects.toThrow('No AI API key');
  });
});
