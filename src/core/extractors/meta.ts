import type { Metadata } from '../types';
import { defined, doiOf, normalizeAuthor, yearOf } from './common';

/** Highwire (citation_*) → Dublin Core (dc.*) → OpenGraph (og:*), resolved per field. */
export function fromMeta(doc: Document): Partial<Metadata> {
  const tags = new Map<string, string[]>();
  for (const el of doc.querySelectorAll('meta[content]')) {
    const key = (
      el.getAttribute('name') ?? el.getAttribute('property')
    )?.toLowerCase();
    const val = el.getAttribute('content')?.trim();
    if (key && val) (tags.get(key) ?? tags.set(key, []).get(key))?.push(val);
  }
  const first = (...keys: string[]) =>
    keys.map((k) => tags.get(k)?.[0]).find(Boolean);
  const all = (...keys: string[]) =>
    keys.map((k) => tags.get(k)).find(Boolean) ?? [];

  const p1 = first('citation_firstpage');
  const p2 = first('citation_lastpage');

  return defined({
    title: first('citation_title', 'dc.title', 'og:title'),
    authors: all('citation_author', 'dc.creator').map(normalizeAuthor),
    year: yearOf(
      first(
        'citation_publication_date',
        'citation_date',
        'citation_online_date',
        'dc.date',
        'article:published_time',
      ),
    ),
    journal: first('citation_journal_title', 'prism.publicationname'),
    booktitle: first('citation_conference_title', 'citation_conference'),
    volume: first('citation_volume', 'prism.volume'),
    issue: first('citation_issue', 'prism.number'),
    pages: p1 && (p2 ? `${p1}–${p2}` : p1),
    publisher: first('citation_publisher', 'dc.publisher'),
    doi: doiOf(first('citation_doi', 'dc.identifier', 'dc.identifier.doi')),
    url: first('citation_abstract_html_url', 'og:url'),
  });
}
