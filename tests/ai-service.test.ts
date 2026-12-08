// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { Metadata } from '../src/core/types';
import { runAiFallback, testAiProviderConnection } from '../src/ai/service';

const metadata: Metadata = {
  title: 'Extracted title',
  authors: [],
  url: 'https://example.org/article',
  type: 'misc',
};

const aiResponse = {
  output_text: JSON.stringify({
    title: 'AI replacement title',
    authors: ['Ada Lovelace'],
    year: 2024,
    journal: null,
    booktitle: null,
    volume: null,
    issue: null,
    pages: null,
    publisher: null,
    doi: null,
    type: null,
  }),
};

const readableHtml = `<!doctype html><html><body><main>
  <h1>Extracted title</h1>
  <p>Ada Lovelace</p>
  <p>Published in 2024 in an academic journal. This is enough page context to recover citation metadata.</p>
</main></body></html>`;

describe('AI fallback service', () => {
  it('uses the provider only for incomplete metadata and merges missing fields', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(aiResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));

    const result = await runAiFallback({
      html: readableHtml,
      pageTitle: 'Extracted title',
      pageUrl: 'https://example.org/article',
      metadata,
    }, {
      provider: 'openai',
      apiKey: 'test-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result.metadata.title).toBe('Extracted title');
    expect(result.metadata.authors).toEqual(['Ada Lovelace']);
    expect(result.metadata.year).toBe(2024);
    expect(result.filledFields).toEqual(['authors', 'year']);
  });

  it('does not send a request when core fields, DOI and publication venue are present', async () => {
    const fetchMock = vi.fn();
    const complete: Metadata = {
      title: 'Complete paper',
      authors: ['Ada Lovelace'],
      year: 2024,
      journal: 'Journal of Tests',
      volume: '12',
      issue: '2',
      pages: '15–23',
      publisher: 'Test Publisher',
      doi: '10.1234/complete',
      url: 'https://example.org/article',
      type: 'article',
    };

    const result = await runAiFallback({
      html: readableHtml,
      pageTitle: 'Complete paper',
      pageUrl: 'https://example.org/article',
      metadata: complete,
    }, {
      provider: 'openai',
      apiKey: 'test-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.metadata).toEqual(complete);
    expect(result.warnings[0]).toContain('not needed');
  });

  it('runs for complete title/authors/year when DOI and publication venue are missing', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      output_text: JSON.stringify({
        title: null,
        authors: null,
        year: null,
        journal: null,
        booktitle: 'Advances in Neural Information Processing Systems (NIPS 2017)',
        volume: '30',
        issue: null,
        pages: '5998–6008',
        publisher: 'Curran Associates, Inc.',
        doi: '10.48550/arXiv.1706.03762',
        type: 'inproceedings',
        inferredFields: ['booktitle', 'volume', 'pages', 'publisher', 'type'],
      }),
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const arxivMetadata: Metadata = {
      title: 'Attention Is All You Need',
      authors: ['Ashish Vaswani', 'Noam Shazeer'],
      year: 2017,
      url: 'https://arxiv.org/abs/1706.03762',
      type: 'misc',
    };

    const result = await runAiFallback({
      html: '<html><body><main><h1>Attention Is All You Need</h1><p>DOI: 10.48550/arXiv.1706.03762. This paper presents a new network architecture.</p></main></body></html>',
      pageTitle: 'Attention Is All You Need',
      pageUrl: 'https://arxiv.org/abs/1706.03762',
      metadata: arxivMetadata,
    }, {
      provider: 'openai',
      apiKey: 'test-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result.metadata.title).toBe('Attention Is All You Need');
    expect(result.metadata.doi).toBe('10.48550/arXiv.1706.03762');
    expect(result.metadata.journal).toBeUndefined();
    expect(result.metadata.booktitle).toBe('Advances in Neural Information Processing Systems (NIPS 2017)');
    expect(result.metadata.volume).toBe('30');
    expect(result.metadata.pages).toBe('5998–6008');
    expect(result.metadata.publisher).toBe('Curran Associates, Inc.');
    expect(result.metadata.type).toBe('inproceedings');
    expect(result.warnings.join(' ')).toContain('verify these fields');
  });

  it('recovers proceedings metadata for an arXiv preprint when a unique publication match is known', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      output_text: JSON.stringify({
        title: null,
        authors: null,
        year: null,
        journal: null,
        booktitle: 'Advances in Neural Information Processing Systems (NIPS 2017)',
        volume: '30',
        issue: null,
        pages: '5998–6008',
        publisher: 'Curran Associates, Inc.',
        doi: null,
        type: 'inproceedings',
        inferredFields: ['booktitle', 'volume', 'pages', 'publisher', 'type'],
      }),
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const arxivMetadata: Metadata = {
      title: 'Attention Is All You Need',
      authors: [
        'Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit',
        'Llion Jones', 'Aidan N. Gomez', 'Lukasz Kaiser', 'Illia Polosukhin',
      ],
      year: 2017,
      doi: '10.48550/arXiv.1706.03762',
      url: 'https://arxiv.org/abs/1706.03762',
      type: 'misc',
    };

    const result = await runAiFallback({
      html: '<html><body><main><h1>Attention Is All You Need</h1><p>Preprint posted 12 Jun 2017. This paper presents a new network architecture based solely on attention mechanisms.</p></main></body></html>',
      pageTitle: 'Attention Is All You Need',
      pageUrl: 'https://arxiv.org/abs/1706.03762',
      metadata: arxivMetadata,
    }, {
      provider: 'openai',
      apiKey: 'test-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result.metadata.booktitle).toContain('Advances in Neural Information Processing Systems');
    expect(result.metadata.volume).toBe('30');
    expect(result.metadata.pages).toBe('5998–6008');
    expect(result.metadata.publisher).toBe('Curran Associates, Inc.');
    expect(result.metadata.journal).toBeUndefined();
    expect(result.metadata.type).toBe('inproceedings');
    expect(result.warnings.join(' ')).toContain('verify these fields');
  });

  it('skips the provider when the captured page has no readable text', async () => {
    const fetchMock = vi.fn();

    const result = await runAiFallback({
      html: '<html><body><script>hidden()</script></body></html>',
      pageTitle: 'Article',
      pageUrl: 'https://example.org/article',
      metadata,
    }, {
      provider: 'openai',
      apiKey: 'test-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.metadata).toEqual(metadata);
    expect(result.warnings[0]).toContain('not contain enough readable text');
  });
});


describe('AI provider connection test', () => {
  it('sends synthetic test text and does not depend on page metadata or AI enabled state', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      expect(payload.input).toContain('BibItNow! provider connection test');
      expect(payload.input).not.toContain('private article text');
      return new Response(JSON.stringify({ output_text: JSON.stringify({
        title: null,
        authors: null,
        year: null,
        journal: null,
        booktitle: null,
        volume: null,
        issue: null,
        pages: null,
        publisher: null,
        doi: null,
        type: null,
      }) }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await expect(testAiProviderConnection({
      provider: 'openai',
      apiKey: 'test-key',
      fetchImpl: fetchMock as unknown as typeof fetch,
    })).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
