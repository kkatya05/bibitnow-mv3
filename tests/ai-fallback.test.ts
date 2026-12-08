import { describe, expect, it } from 'vitest';
import type { Metadata } from '../src/core/types';
import { mergeAiMetadata } from '../src/ai/merge';
import { parseAiMetadataCandidate } from '../src/ai/extraction/schema';

const baseMetadata: Metadata = {
  title: 'Extracted title',
  authors: [],
  year: undefined,
  journal: 'Journal from page',
  doi: undefined,
  url: 'https://example.org/article',
  type: 'misc',
};

const emptyCandidate = {
  title: null,
  authors: null,
  year: null,
  journal: null,
  booktitle: null,
  volume: null,
  issue: null,
  pages: null,
  publisher: null,
  doi: null,
  type: null,
};

describe('AI fallback metadata validation and merge', () => {
  it('fills only missing values and never overwrites parser values', () => {
    const result = mergeAiMetadata(baseMetadata, {
      ...emptyCandidate,
      title: 'AI replacement title',
      authors: ['Ada Lovelace', 'Alan Turing'],
      year: 2022,
      journal: 'AI replacement journal',
      volume: '18',
      doi: 'https://doi.org/10.1234/Example.1',
    });

    expect(result.metadata).toMatchObject({
      title: 'Extracted title',
      authors: ['Ada Lovelace', 'Alan Turing'],
      year: 2022,
      journal: 'Journal from page',
      volume: '18',
      doi: '10.1234/Example.1',
      url: 'https://example.org/article',
    });
    expect(result.filledFields).toEqual(['authors', 'year', 'volume', 'doi']);
  });

  it('ignores malformed DOI and out-of-range years', () => {
    const result = mergeAiMetadata(baseMetadata, {
      ...emptyCandidate,
      year: 2301,
      doi: '10/not-a-doi',
    });

    expect(result.metadata.year).toBeUndefined();
    expect(result.metadata.doi).toBeUndefined();
    expect(result.filledFields).toEqual([]);
    expect(result.warnings).toContain(
      'AI returned a DOI that did not pass format validation.',
    );
  });

  it('validates model fields, trims strings and removes duplicate authors', () => {
    const candidate = parseAiMetadataCandidate({
      ...emptyCandidate,
      title: '  Example   title  ',
      authors: [' Ada Lovelace ', 'Ada Lovelace', ''],
      year: 2020,
      type: 'article',
      ignored: 'untrusted extra field',
    });

    expect(candidate).toMatchObject({
      title: 'Example title',
      authors: ['Ada Lovelace'],
      year: 2020,
      type: 'article',
    });
  });


  it('refines generic arXiv type and reports knowledge-inferred publication fields', () => {
    const result = mergeAiMetadata(
      { title: 'Attention Is All You Need', authors: [], type: 'misc' },
      {
        ...emptyCandidate,
        booktitle: 'Advances in Neural Information Processing Systems 30',
        volume: '30',
        pages: '5998–6008',
        type: 'inproceedings',
        inferredFields: ['booktitle', 'volume', 'pages', 'type'],
      },
    );

    expect(result.metadata).toMatchObject({
      booktitle: 'Advances in Neural Information Processing Systems 30',
      volume: '30',
      pages: '5998–6008',
      type: 'inproceedings',
    });
    expect(result.warnings.join(' ')).toContain('booktitle, volume, pages, type');
  });

  it('rejects a non-object model response', () => {
    expect(() => parseAiMetadataCandidate('not-json')).toThrow(
      'AI returned an invalid metadata object',
    );
  });
});
