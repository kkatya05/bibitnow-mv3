import type { Metadata } from '../types';
import { defined, merge } from './common';
import { fromJsonLd } from './jsonld';
import { fromMeta } from './meta';
import { fromSiteAdapter } from './sites';

/** Generic metadata is preferred; a domain adapter fills publisher-specific gaps. */
export function extract(doc: Document, url = doc.URL): Metadata {
  const m = merge(
    fromMeta(doc),
    fromSiteAdapter(doc, url),
    fromJsonLd(doc),
    defined({
      title: doc.title.trim(),
      url: doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? url,
    }),
  );
  return {
    authors: [],
    title: '',
    ...m,
    type: m.type ?? (m.booktitle ? 'inproceedings' : m.journal ? 'article' : 'misc'),
  };
}

/** For popup code: a PageSnapshot's HTML is parsed into an inert document (no scripts run). */
export const extractFromHtml = (html: string, url: string): Metadata =>
  extract(new DOMParser().parseFromString(html, 'text/html'), url);
