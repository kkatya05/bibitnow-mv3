// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureAndSend } from '../src/content/capture';

const sent: unknown[] = [];
const sendMessage = vi.fn(async (message: unknown) => { sent.push(message); });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sent.length = 0;
});

describe('arXiv HTML capture fallback', () => {
  it('keeps the original snapshot when not on arXiv', async () => {
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    vi.stubGlobal('fetch', vi.fn());
    document.title = 'Local test';
    document.body.innerHTML = '<p>Article body</p>';

    await captureAndSend('case-1', 100_000);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      type: 'bibitnow/capture-result',
      requestId: 'case-1',
      snapshot: { title: 'Local test', truncated: false },
    });
    expect((sent[0] as { snapshot: { metadataHtml?: string } }).snapshot.metadataHtml).toBeUndefined();
  });

  it('bounds the original HTML size', async () => {
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    document.body.innerHTML = '<p>Long content</p>';

    await captureAndSend('case-2', 10);
    expect((sent[0] as { snapshot: { html: string; truncated: boolean } }).snapshot).toMatchObject({
      truncated: true,
    });
    expect((sent[0] as { snapshot: { html: string } }).snapshot.html.length).toBe(10);
  });
});
