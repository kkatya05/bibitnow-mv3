// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractFromHtml } from '../src/core/extractors';
import { toBibtex } from '../src/core/formatters/bibtex';
import { fromSiteAdapter, SITE_ADAPTERS } from '../src/core/extractors/sites';

type Fixture = { id: string; source: string; canonicalUrl: string };
const manifest = JSON.parse(
  readFileSync(new URL('./fixtures/manifest.json', import.meta.url), 'utf8'),
) as { fixtures: Fixture[] };

describe('publisher fixture regression suite', () => {
  it.each(manifest.fixtures)(
    '$id matches its manually curated expected metadata',
    (fixture) => {
      const html = readFileSync(
        new URL(`./fixtures/${fixture.id}.html`, import.meta.url),
        'utf8',
      );
      const expected = JSON.parse(
        readFileSync(
          new URL(`./fixtures/${fixture.id}.expected.json`, import.meta.url),
          'utf8',
        ),
      ) as Record<string, unknown>;
      const comparable = Object.fromEntries(
        Object.entries(expected).filter(([, value]) => value !== null),
      );

      expect(extractFromHtml(html, fixture.canonicalUrl)).toMatchObject(
        comparable,
      );
    },
  );

  it.each(manifest.fixtures)(
    '$id produces a usable BibTeX entry',
    (fixture) => {
      const html = readFileSync(
        new URL(`./fixtures/${fixture.id}.html`, import.meta.url),
        'utf8',
      );
      const metadata = extractFromHtml(html, fixture.canonicalUrl);
      const bibtex = toBibtex(metadata);

      expect(bibtex).toMatch(/^@(article|inproceedings|book|misc)\\{/);
      expect(bibtex).toContain('title = {');
      if (metadata.authors.length) expect(bibtex).toContain('author = {');
      if (metadata.year) expect(bibtex).toContain(`year = {${metadata.year}}`);
    },
  );
});

describe('site adapter registry', () => {
  it('routes all six supported domains to distinct adapters', () => {
    const urls = [
      'https://arxiv.org/abs/1706.03762',
      'https://dl.acm.org/doi/10.1145/1',
      'https://scholar.google.com/citations?user=test',
      'https://ieeexplore.ieee.org/document/1',
      'https://www.sciencedirect.com/science/article/pii/1',
      'https://link.springer.com/article/10.1000/test',
    ];
    expect(
      urls.map(
        (url) =>
          SITE_ADAPTERS.find((adapter) =>
            adapter.hosts.some(
              (host) =>
                new URL(url).hostname === host ||
                new URL(url).hostname.endsWith(`.${host}`),
            ),
          )?.id,
      ),
    ).toEqual([
      'arxiv',
      'acm',
      'google-scholar',
      'ieee',
      'sciencedirect',
      'springer',
    ]);
  });

  it('supports IEEE plural author metadata and canonical URL fallback', () => {
    const doc = new DOMParser().parseFromString(
      '<meta name="citation_title" content="A paper"><meta name="citation_authors" content="Doe, Jane; Smith, John"><link rel="canonical" href="https://ieeexplore.ieee.org/document/42">',
      'text/html',
    );
    expect(
      fromSiteAdapter(doc, 'https://ieeexplore.ieee.org/document/42'),
    ).toMatchObject({
      title: 'A paper',
      authors: ['Jane Doe', 'John Smith'],
      url: 'https://ieeexplore.ieee.org/document/42',
      type: 'article',
    });
  });

  it('reads Google Scholar detail rows when citation meta tags are absent', () => {
    const doc = new DOMParser().parseFromString(
      '<div id="gsc_oci_title">A Scholar paper</div><div class="row"><div class="gsc_oci_field">Authors</div><div class="gsc_oci_value">Doe, Jane; Smith, John</div></div><div class="row"><div class="gsc_oci_field">Publication date</div><div class="gsc_oci_value">2021</div></div><div class="row"><div class="gsc_oci_field">Journal</div><div class="gsc_oci_value">Journal of Tests</div></div>',
      'text/html',
    );
    expect(fromSiteAdapter(doc, 'https://scholar.google.com/citations?user=test')).toMatchObject({
      title: 'A Scholar paper',
      authors: ['Jane Doe', 'John Smith'],
      year: 2021,
      journal: 'Journal of Tests',
      type: 'article',
    });
  });

  it('does not apply publisher rules to unrelated hosts', () => {
    const doc = new DOMParser().parseFromString('<h1>Title</h1>', 'text/html');
    expect(fromSiteAdapter(doc, 'https://example.org/paper')).toEqual({});
  });
});
