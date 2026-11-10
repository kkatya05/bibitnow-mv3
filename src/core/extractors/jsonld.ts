import type { Metadata } from '../types';
import { defined, doiOf, normalizeAuthor, yearOf } from './common';

type Json = Record<string, unknown>;

const ARTICLE = /Article|Report|Paper|Chapter/; // ScholarlyArticle, TechArticle, ...

const isObj = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] =>
  Array.isArray(v) ? v : v === undefined ? [] : [v];
const flat = (x: unknown): Json[] =>
  list(x).flatMap((v) => (isObj(v) ? [v, ...flat(v['@graph'])] : []));

/** String or number as text; for objects, the `name` field. */
const str = (v: unknown): string | undefined =>
  typeof v === 'string' || typeof v === 'number'
    ? String(v)
    : isObj(v)
      ? str(v.name)
      : undefined;
const urlOf = (v: unknown): string | undefined =>
  isObj(v) ? str(v['@id']) : str(v);

const nameOf = (p: unknown): string =>
  str(p) ??
  (isObj(p)
    ? [str(p.givenName), str(p.familyName)].filter(Boolean).join(' ')
    : '');

/** Data from <script type="application/ld+json">: the first *Article node wins. */
export function fromJsonLd(doc: Document): Partial<Metadata> {
  for (const script of doc.querySelectorAll(
    'script[type="application/ld+json"]',
  )) {
    let data: unknown;
    try {
      data = JSON.parse(script.textContent ?? '');
    } catch {
      continue; // page content is not under our control
    }
    const n = flat(data).find((n) =>
      list(n['@type']).some((t) => typeof t === 'string' && ARTICLE.test(t)),
    );
    if (!n) continue;

    const p1 = str(n.pageStart);
    const p2 = str(n.pageEnd);
    return defined({
      title: str(n.headline) ?? str(n.name),
      authors: list(n.author ?? n.creator)
        .map(nameOf)
        .filter(Boolean)
        .map(normalizeAuthor),
      year: yearOf(n.datePublished ?? n.dateCreated),
      journal: str(n.isPartOf),
      volume: str(n.volumeNumber),
      pages: str(n.pagination) ?? (p1 && (p2 ? `${p1}–${p2}` : p1)),
      publisher: str(n.publisher),
      doi: doiOf(n.doi ?? n.identifier),
      url: urlOf(n.url) ?? urlOf(n.mainEntityOfPage),
    });
  }
  return {};
}
