
import type { Metadata } from '../types';
import { defined, doiOf, normalizeAuthor, yearOf } from './common';

type SiteAdapter = {
  id: string;
  hosts: readonly string[];
  meta: Partial<
    Record<
      | 'title'
      | 'authors'
      | 'date'
      | 'journal'
      | 'volume'
      | 'issue'
      | 'firstPage'
      | 'lastPage'
      | 'publisher'
      | 'doi'
      | 'url',
      readonly string[]
    >
  >;
  selectors?: Partial<
    Record<'title' | 'authors' | 'date' | 'journal', readonly string[]>
  >;
};

export const SITE_ADAPTERS: readonly SiteAdapter[] = [
  {
    id: 'arxiv',
    hosts: ['arxiv.org'],
    meta: {
      title: ['citation_title'],
      authors: ['citation_author'],
      date: ['citation_date', 'citation_publication_date'],
      journal: ['citation_journal_title'],
      doi: ['citation_doi'],
      url: ['citation_abstract_html_url'],
    },
    selectors: {
      title: ['h1.title'],
      authors: ['.authors'],
      date: ['.dateline'],
    },
  },
  {
    id: 'acm',
    hosts: ['dl.acm.org'],
    meta: {
      title: ['citation_title'],
      authors: ['citation_author'],
      date: ['citation_publication_date', 'citation_date'],
      journal: ['citation_journal_title'],
      volume: ['citation_volume'],
      issue: ['citation_issue'],
      firstPage: ['citation_firstpage'],
      lastPage: ['citation_lastpage'],
      publisher: ['citation_publisher'],
      doi: ['citation_doi'],
      url: ['citation_abstract_html_url'],
    },
    selectors: {
      title: ['h1.citation__title'],
      authors: ['.loa__author-name'],
    },
  },
  {
    id: 'google-scholar',
    hosts: ['scholar.google.com'],
    meta: {
      title: ['citation_title'],
      authors: ['citation_author'],
      date: ['citation_publication_date', 'citation_date'],
      journal: ['citation_journal_title'],
      volume: ['citation_volume'],
      issue: ['citation_issue'],
      firstPage: ['citation_firstpage'],
      lastPage: ['citation_lastpage'],
      doi: ['citation_doi'],
      url: ['citation_abstract_html_url'],
    },
    selectors: { title: ['#gsc_oci_title'] },
  },
  {
    id: 'ieee',
    hosts: ['ieeexplore.ieee.org'],
    meta: {
      title: ['citation_title'],
      authors: ['citation_author', 'citation_authors'],
      date: ['citation_date', 'citation_publication_date'],
      journal: ['citation_journal_title'],
      volume: ['citation_volume'],
      issue: ['citation_issue'],
      firstPage: ['citation_firstpage'],
      lastPage: ['citation_lastpage'],
      publisher: ['citation_publisher'],
      doi: ['citation_doi'],
      url: ['citation_abstract_html_url'],
    },
    selectors: {
      title: ['h1.document-title', '.document-title'],
      authors: ['.authors-info .authors', '.doc-authors-list'],
    },
  },
  {
    id: 'sciencedirect',
    hosts: ['sciencedirect.com'],
    meta: {
      title: ['citation_title'],
      authors: ['citation_author'],
      date: ['citation_publication_date', 'citation_date'],
      journal: ['citation_journal_title', 'prism.publicationname'],
      volume: ['citation_volume', 'prism.volume'],
      issue: ['citation_issue', 'prism.number'],
      firstPage: ['citation_firstpage'],
      lastPage: ['citation_lastpage'],
      publisher: ['citation_publisher'],
      doi: ['citation_doi'],
      url: ['citation_abstract_html_url'],
    },
    selectors: {
      title: ['h1'],
      authors: ['.author-group .author'],
      journal: ['.publication-title'],
    },
  },
  {
    id: 'springer',
    hosts: ['link.springer.com', 'springer.com'],
    meta: {
      title: ['citation_title', 'dc.title'],
      authors: ['citation_author', 'dc.creator'],
      date: ['citation_publication_date', 'citation_date', 'dc.date'],
      journal: ['citation_journal_title', 'prism.publicationname'],
      volume: ['citation_volume', 'prism.volume'],
      issue: ['citation_issue', 'prism.number'],
      firstPage: ['citation_firstpage'],
      lastPage: ['citation_lastpage'],
      publisher: ['citation_publisher', 'dc.publisher'],
      doi: ['citation_doi', 'dc.identifier'],
      url: ['citation_abstract_html_url'],
    },
    selectors: {
      title: ['h1.c-article-title'],
      authors: ['.c-article-author-list__item'],
      journal: ['.JournalTitle'],
    },
  },
];

function adapterFor(url: string): SiteAdapter | undefined {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return SITE_ADAPTERS.find((adapter) =>
      adapter.hosts.some(
        (domain) => host === domain || host.endsWith(`.${domain}`),
      ),
    );
  } catch {
    return undefined;
  }
}

function metaValues(doc: Document, names: readonly string[]): string[] {
  const values: string[] = [];
  for (const name of names) {
    for (const node of doc.querySelectorAll('meta[content]')) {
      const key = (
        node.getAttribute('name') ??
        node.getAttribute('property') ??
        ''
      ).toLowerCase();
      const value = node.getAttribute('content')?.trim();
      if (key === name && value && !values.includes(value)) values.push(value);
    }
  }
  return values;
}

function selectedText(doc: Document, selectors: readonly string[] = []): string[] {
  for (const selector of selectors) {
    const values = Array.from(doc.querySelectorAll(selector))
      .map((node) => node.textContent?.replace(/\s+/g, ' ').trim() ?? '')
      .filter(Boolean);
    if (values.length) return values;
  }
  return [];
}

function scholarDetails(doc: Document, label: string): string[] {
  for (const field of Array.from(doc.querySelectorAll('.gsc_oci_field'))) {
    if (field.textContent?.trim().toLowerCase() !== label) continue;
    const value = field.parentElement
      ?.querySelector('.gsc_oci_value')
      ?.textContent?.trim();
    if (value) return [value];
  }
  return [];
}

/** Domain-routed fallbacks for the six publisher/research platforms in our fixture set. */
export function fromSiteAdapter(doc: Document, url: string): Partial<Metadata> {
  const adapter = adapterFor(url);
  if (!adapter) return {};

  const values = (
    field: keyof SiteAdapter['meta'],
    selectors?: readonly string[],
  ) => {
    const meta = metaValues(doc, adapter.meta[field] ?? []);
    return meta.length ? meta : selectedText(doc, selectors);
  };

  const title = values('title', adapter.selectors?.title)[0];
  const authorMetaOrSelectors = values('authors', adapter.selectors?.authors);
  const authorValues =
    authorMetaOrSelectors.length > 0
      ? authorMetaOrSelectors
      : adapter.id === 'google-scholar'
        ? scholarDetails(doc, 'authors')
        : [];
  const authors = authorValues
    .flatMap((value) => (value.includes(';') ? value.split(';') : [value]))
    .map((value) =>
      adapter.id === 'arxiv' ? value.replace(/^authors?:\s*/i, '') : value,
    )
    .map(normalizeAuthor)
    .filter(Boolean);
  const date =
    values('date', adapter.selectors?.date)[0] ??
    (adapter.id === 'google-scholar'
      ? scholarDetails(doc, 'publication date')[0]
      : undefined);
  const journal =
    values('journal', adapter.selectors?.journal)[0] ??
    (adapter.id === 'google-scholar'
      ? scholarDetails(doc, 'journal')[0]
      : undefined);
  const firstPage = values('firstPage')[0];
  const lastPage = values('lastPage')[0];
  const canonical =
    doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  const rawUrl = values('url')[0];
  const canonicalDoi =
    adapter.id === 'springer' ? doiOf(canonical ?? '') : undefined;

  return defined({
    title,
    authors,
    year: yearOf(date),
    journal,
    volume:
      values('volume')[0] ??
      (adapter.id === 'google-scholar'
        ? scholarDetails(doc, 'volume')[0]
        : undefined),
    issue:
      values('issue')[0] ??
      (adapter.id === 'google-scholar'
        ? scholarDetails(doc, 'issue')[0]
        : undefined),
    pages:
      firstPage && (lastPage ? `${firstPage}–${lastPage}` : firstPage),
    publisher: values('publisher')[0],
    doi: doiOf(values('doi')[0]) ?? canonicalDoi,
    url: rawUrl ?? canonical,
    // An arXiv page identifies a repository preprint, not necessarily a journal article.
    // Leave its type generic so AI/Crossref enrichment can refine it to article or inproceedings.
    type: adapter.id === 'arxiv' ? ('misc' as const) : ('article' as const),
  });
}
