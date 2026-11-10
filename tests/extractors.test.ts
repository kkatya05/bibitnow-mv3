// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extract, extractFromHtml } from '../src/core/extractors';

const parse = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html');
const ld = (o: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(o)}</script>`;

describe('extract: meta tags', () => {
  const m = extract(
    parse(`<head><title>Tab title</title>
    <meta name="citation_title" content="  Deep Learning for BibTeX  ">
    <meta name="citation_author" content="Petrov, Ivan">
    <meta name="citation_author" content="Anna Smith">
    <meta name="citation_publication_date" content="2023/05/14">
    <meta name="citation_journal_title" content="Journal of Tests">
    <meta name="citation_volume" content="12"><meta name="citation_issue" content="3">
    <meta name="citation_firstpage" content="101"><meta name="citation_lastpage" content="115">
    <meta name="citation_doi" content="doi:10.1000/xyz123.">
    <meta property="og:url" content="https://example.org/paper"></head>`),
    'https://fallback.example/',
  );

  it('reads Highwire fields', () => {
    expect(m).toMatchObject({
      type: 'article',
      title: 'Deep Learning for BibTeX',
      year: 2023,
      journal: 'Journal of Tests',
      volume: '12',
      issue: '3',
      pages: '101–115',
      url: 'https://example.org/paper',
    });
  });
  it('normalizes authors to "First Last"', () => {
    expect(m.authors).toEqual(['Ivan Petrov', 'Anna Smith']);
  });
  it('strips the DOI prefix and trailing dot', () => {
    expect(m.doi).toBe('10.1000/xyz123');
  });
});

describe('extract: priorities and fallbacks', () => {
  it('Highwire beats Dublin Core and OpenGraph', () => {
    const m = extract(
      parse(
        `<meta property="og:title" content="OG"><meta name="DC.title" content="DC"><meta name="citation_title" content="HW">`,
      ),
    );
    expect(m.title).toBe('HW');
  });
  it('Dublin Core works without Highwire', () => {
    const m = extract(
      parse(
        `<meta name="DC.title" content="DC"><meta name="DC.creator" content="Ivan Petrov"><meta name="DC.date" content="2020-01-02">`,
      ),
    );
    expect(m).toMatchObject({
      title: 'DC',
      authors: ['Ivan Petrov'],
      year: 2020,
      type: 'misc',
    });
  });
  it('a conference title gives inproceedings', () => {
    const m = extract(
      parse(
        `<meta name="citation_title" content="T"><meta name="citation_conference_title" content="ICML 2024">`,
      ),
    );
    expect(m.type).toBe('inproceedings');
  });
  it('falls back to <title> and the given URL', () => {
    const m = extract(
      parse('<title> Just a page </title>'),
      'https://example.org/x',
    );
    expect(m).toMatchObject({
      title: 'Just a page',
      url: 'https://example.org/x',
      authors: [],
    });
  });
});

describe('extract: JSON-LD', () => {
  it('reads an article from @graph', () => {
    const m = extract(
      parse(
        ld({
          '@graph': [
            { '@type': 'WebSite', name: 'Site' },
            {
              '@type': 'ScholarlyArticle',
              headline: 'LD Title',
              author: [
                { name: 'Ivan Petrov' },
                { givenName: 'Anna', familyName: 'Smith' },
                { '@id': '#x' },
              ],
              datePublished: '2021-06-01',
              isPartOf: { name: 'Nature' },
              volumeNumber: 7,
              pageStart: 5,
              pageEnd: 9,
              doi: '10.1038/abc',
              mainEntityOfPage: { '@id': 'https://example.org/ld' },
            },
          ],
        }),
      ),
    );
    expect(m).toMatchObject({
      title: 'LD Title',
      authors: ['Ivan Petrov', 'Anna Smith'],
      year: 2021,
      journal: 'Nature',
      volume: '7',
      pages: '5–9',
      doi: '10.1038/abc',
      url: 'https://example.org/ld',
      type: 'article',
    });
  });
  it('fills gaps but does not overwrite meta tags', () => {
    const m = extract(
      parse(
        `<meta name="citation_title" content="Meta">${ld({ '@type': 'Article', headline: 'LD', datePublished: '1999' })}`,
      ),
    );
    expect(m).toMatchObject({ title: 'Meta', year: 1999 });
  });
  it('ignores broken JSON-LD', () => {
    const m = extract(
      parse(
        `<title>T</title><script type="application/ld+json">{oops</script>`,
      ),
    );
    expect(m.title).toBe('T');
  });
});

describe('extractFromHtml', () => {
  it('parses a captured page snapshot', () => {
    const html = `<html><head><title>x</title><meta name="citation_title" content="From snapshot"></head></html>`;
    expect(extractFromHtml(html, 'https://example.org/s')).toMatchObject({
      title: 'From snapshot',
      url: 'https://example.org/s',
    });
  });
});
