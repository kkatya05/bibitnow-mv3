// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractFromHtml } from '../src/core/extractors';
import { getAiFallbackMissingTargets } from '../src/ai/service';

const arxivAbsHtml = `<!doctype html>
<html><head>
  <title>Attention Is All You Need</title>
  <meta name="citation_title" content="Attention Is All You Need">
  <meta name="citation_author" content="Ashish Vaswani">
  <meta name="citation_author" content="Noam Shazeer">
  <meta name="citation_author" content="Niki Parmar">
  <meta name="citation_date" content="2017/06/12">
</head><body>
  <h1>Attention Is All You Need</h1>
  <p>Authors: Ashish Vaswani, Noam Shazeer, Niki Parmar</p>
  <p>DOI: <a href="https://doi.org/10.48550/arXiv.1706.03762">10.48550/arXiv.1706.03762</a></p>
  <p>Abstract: We propose a new simple network architecture based solely on attention mechanisms.</p>
</body></html>`;

describe('arXiv AI fallback trigger', () => {
  it('runs AI enrichment for arXiv when title/authors/year exist but venue is missing', () => {
    const metadata = extractFromHtml(
      arxivAbsHtml,
      'https://arxiv.org/abs/1706.03762',
    );

    expect(metadata.title).toBe('Attention Is All You Need');
    expect(metadata.authors.length).toBeGreaterThan(0);
    expect(metadata.year).toBe(2017);
    expect(metadata.journal).toBeUndefined();

    expect(metadata.type).toBe('misc');
    expect(getAiFallbackMissingTargets(metadata)).toContain('journal/conference proceedings');
    expect(getAiFallbackMissingTargets(metadata)).toContain('volume');
    expect(getAiFallbackMissingTargets(metadata)).toContain('pages');
  });
});
