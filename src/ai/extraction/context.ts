import type { Metadata } from '../../core/types';
import type { AiExtractionContext } from '../types';

export const MAX_AI_PAGE_TEXT_CHARACTERS = 12_000;

const REMOVE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'iframe',
  'nav',
  'footer',
  'form',
  'button',
  '[aria-hidden="true"]',
  '[hidden]',
].join(',');

function visibleTextFromHtml(html: string): string {
  const document = new DOMParser().parseFromString(html, 'text/html');
  const roots = Array.from(
    document.querySelectorAll<HTMLElement>('main, article, [role="main"]'),
  );
  const preferred = roots
    .map((element) => ({ element, length: (element.textContent ?? '').trim().length }))
    .filter((entry) => entry.length >= 250)
    .sort((a, b) => b.length - a.length)[0]?.element;

  const root = (preferred ?? document.body ?? document.documentElement).cloneNode(
    true,
  ) as HTMLElement;

  root.querySelectorAll(REMOVE_SELECTORS).forEach((element) => element.remove());

  return (root.innerText || root.textContent || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\t\r ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
    .slice(0, MAX_AI_PAGE_TEXT_CHARACTERS);
}

/**
 * Prepare a bounded text-only context. The original HTML is never sent to the
 * provider, and scripts/forms/navigation are excluded from the extracted text.
 */
export function buildAiExtractionContext(input: {
  html: string;
  pageTitle: string;
  pageUrl: string;
  metadata: Metadata;
}): AiExtractionContext {
  return {
    pageTitle: input.pageTitle.trim().slice(0, 500),
    pageUrl: input.pageUrl.trim().slice(0, 2_000),
    pageText: visibleTextFromHtml(input.html),
    extracted: {
      ...input.metadata,
      authors: [...input.metadata.authors],
    },
  };
}
