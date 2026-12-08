// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Metadata } from '../src/core/types';
import {
  buildAiExtractionContext,
  MAX_AI_PAGE_TEXT_CHARACTERS,
} from '../src/ai/extraction/context';

const metadata: Metadata = {
  title: 'Example paper',
  authors: [],
  url: 'https://example.org/paper',
  type: 'misc',
};

describe('AI context preparation', () => {
  it('sends readable article text, not scripts or navigation', () => {
    const context = buildAiExtractionContext({
      html: `<!doctype html><html><body>
        <nav>Navigation item</nav>
        <main><h1>Research title</h1><p>Jane Doe, John Smith</p><p>Published in 2024.</p></main>
        <script>window.secret = 'must not be sent';</script>
        <footer>Footer content</footer>
      </body></html>`,
      pageTitle: 'Research title',
      pageUrl: 'https://example.org/paper',
      metadata,
    });

    expect(context.pageText).toContain('Research title');
    expect(context.pageText).toContain('Jane Doe');
    expect(context.pageText).not.toContain('must not be sent');
    expect(context.pageText).not.toContain('Navigation item');
    expect(context.pageText).not.toContain('Footer content');
    expect(context.pageUrl).toBe('https://example.org/paper');
  });

  it('limits text sent to the provider', () => {
    const longText = 'metadata evidence '.repeat(2_000);
    const context = buildAiExtractionContext({
      html: `<main><p>${longText}</p></main>`,
      pageTitle: 'Research title',
      pageUrl: 'https://example.org/paper',
      metadata,
    });

    expect(context.pageText.length).toBe(MAX_AI_PAGE_TEXT_CHARACTERS);
  });
});
