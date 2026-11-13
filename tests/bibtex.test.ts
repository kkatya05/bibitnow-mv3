// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractFromHtml } from '../src/core/extractors';
import {
  escapeTex,
  makeKey,
  protectCaps,
  toBibtex,
} from '../src/core/formatters/bibtex';
import type { Metadata } from '../src/core/types';

const base: Metadata = {
  type: 'article',
  title: 'Parsing BibTeX in Chrome',
  authors: ['Ivan Petrov', 'Anna Smith'],
  year: 2024,
  journal: 'Journal of Tests',
  url: 'https://example.org',
};

describe('makeKey', () => {
  it('is surname + year + first significant word', () => {
    expect(makeKey(base)).toBe('petrov2024parsing');
  });
  it('understands the "Last, First" form too', () => {
    expect(makeKey({ ...base, authors: ['Petrov, Ivan'] })).toBe(
      'petrov2024parsing',
    );
  });
  it('transliterates Cyrillic', () => {
    expect(
      makeKey({ ...base, authors: ['Иван Щербаков'], title: 'Анализ данных' }),
    ).toBe('shcherbakov2024analiz');
  });
  it('drops diacritics and falls back to "anon"', () => {
    expect(makeKey({ ...base, authors: ['Jan Müller'], title: 'The' })).toBe(
      'muller2024',
    );
    expect(makeKey({ ...base, authors: [] })).toBe('anon2024parsing');
  });
  it('keeps keys unique within one Set', () => {
    const taken = new Set<string>();
    expect([
      makeKey(base, taken),
      makeKey(base, taken),
      makeKey(base, taken),
    ]).toEqual([
      'petrov2024parsing',
      'petrov2024parsinga',
      'petrov2024parsingb',
    ]);
  });
  it('continues with multi-letter suffixes after z', () => {
    const taken = new Set<string>([
      'petrov2024parsing',
      ...'abcdefghijklmnopqrstuvwxyz'.split('').map((s) => `petrov2024parsing${s}`),
    ]);
    expect(makeKey(base, taken)).toBe('petrov2024parsingaa');
    expect(makeKey(base, taken)).toBe('petrov2024parsingab');
  });
});

describe('escaping', () => {
  it('escapes LaTeX special characters', () => {
    expect(escapeTex('R&D 50% of $x_1$ #1 {a} a~b')).toBe(
      'R\\&D 50\\% of \\$x\\_1\\$ \\#1 \\{a\\} a\\textasciitilde{}b',
    );
  });
  it('protects capitals except an ordinary first capital', () => {
    expect(protectCaps('Parsing BibTeX in Chrome')).toBe(
      'Parsing {BibTeX} in {Chrome}',
    );
    expect(protectCaps('LaTeX and NASA')).toBe('{LaTeX} and {NASA}');
    expect(protectCaps('анализ данных')).toBe('анализ данных');
  });
});

describe('toBibtex', () => {
  it('builds an entry', () => {
    expect(
      toBibtex({
        ...base,
        volume: '3',
        issue: '2',
        pages: '1–9',
        doi: '10.1000/x_y',
      }),
    ).toBe(
      `@article{petrov2024parsing,
  author = {Ivan Petrov and Anna Smith},
  title = {Parsing {BibTeX} in {Chrome}},
  journal = {Journal of Tests},
  year = {2024},
  volume = {3},
  number = {2},
  pages = {1--9},
  doi = {10.1000/x\\_y},
  url = {https://example.org}
}`,
    );
  });
  it('escapes every free-text field, including identifiers and URLs', () => {
    const result = toBibtex({
      ...base,
      authors: ['O’Neil & Smith'],
      volume: '12_3',
      issue: '2% special',
      pages: '1_2–9&10',
      publisher: 'Research & Development',
      doi: '10.1000/a_b%20c',
      url: 'https://example.org/a_b?x=1&y=2',
    });
    expect(result).toContain('author = {O’Neil \\& Smith}');
    expect(result).toContain('volume = {12\\_3}');
    expect(result).toContain('number = {2\\% special}');
    expect(result).toContain('pages = {1\\_2--9\\&10}');
    expect(result).toContain('publisher = {Research \\& Development}');
    expect(result).toContain('doi = {10.1000/a\\_b\\%20c}');
    expect(result).toContain('url = {https://example.org/a\\_b?x=1\\&y=2}');
  });
  it('skips empty fields and defaults to @misc', () => {
    expect(toBibtex({ title: 'T', authors: [] })).toBe(
      '@misc{anon,\n  title = {T}\n}',
    );
  });
  it('works end to end from page HTML', () => {
    const html = `<meta name="citation_title" content="Fast &amp; Safe"><meta name="citation_author" content="Smith, Anna"><meta name="citation_publication_date" content="2022"><meta name="citation_journal_title" content="J">`;
    expect(toBibtex(extractFromHtml(html, 'https://example.org/p'))).toBe(
      `@article{smith2022fast,
  author = {Anna Smith},
  title = {Fast \\& {Safe}},
  journal = {J},
  year = {2022},
  url = {https://example.org/p}
}`,
    );
  });
});
