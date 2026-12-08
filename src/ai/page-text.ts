export const AI_PAGE_TEXT_LIMIT = 5_000;

const REMOVE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'iframe',
  'object',
  'embed',
  'nav',
  'footer',
  'aside',
  'form',
  'button',
  'input',
  'select',
  'textarea',
  '[hidden]',
  '[aria-hidden="true"]',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[style*="display:none" i]',
  '[style*="display: none" i]',
  '[style*="visibility:hidden" i]',
  '[style*="visibility: hidden" i]',
  '.cookie',
  '.cookies',
  '.cookie-banner',
  '.advertisement',
  '.advert',
  '.ads',
  '.sidebar',
].join(',');

/** Convert captured HTML to compact plain text without executing page scripts. */
export function cleanPageText(
  html: string,
  limit = AI_PAGE_TEXT_LIMIT,
): string {
  if (!Number.isInteger(limit) || limit < 1 || typeof html !== 'string') {
    return '';
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(REMOVE_SELECTORS).forEach((node) => node.remove());

  const text = (doc.body?.textContent ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text.slice(0, Math.min(limit, AI_PAGE_TEXT_LIMIT));
}
