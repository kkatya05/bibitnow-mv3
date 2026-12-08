import { describe, expect, it } from 'vitest';
import type { Metadata } from '../src/core/types';
import { validateMetadata } from '../src/ai/metadata-schema';
import { mergeMissingMetadata, metadataQualityScore } from '../src/ai/fallback';

const validMetadata = {
  title: 'A bibliographic paper',
  authors: ['Ada Lovelace'],
  year: 2024,
  journal: 'Journal of Tests',
  booktitle: null,
  volume: null,
  issue: null,
  pages: '1–12',
  publisher: null,
  doi: '10.1234/example',
  url: 'https://example.org/paper',
  type: 'article',
};

describe('AI Metadata validation', () => {
  it('accepts valid Metadata and normalizes whitespace', () => {
    const result = validateMetadata({
      ...validMetadata,
      title: '  A\n bibliographic   paper  ',
      authors: ['Ada Lovelace', 'Ada Lovelace'],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.metadata.title).toBe('A bibliographic paper');
      expect(result.metadata.authors).toEqual(['Ada Lovelace']);
    }
  });

  it('rejects invalid title, year, URL, citation type and unknown keys', () => {
    expect(validateMetadata({ ...validMetadata, title: '' }).ok).toBe(false);
    expect(validateMetadata({ ...validMetadata, year: 99 }).ok).toBe(false);
    expect(
      validateMetadata({ ...validMetadata, url: 'javascript:alert(1)' }).ok,
    ).toBe(false);
    expect(validateMetadata({ ...validMetadata, type: 'patent' }).ok).toBe(false);
    expect(validateMetadata({ ...validMetadata, arbitrary: 'value' }).ok).toBe(false);
  });

  it('rejects malformed or oversized author and title values', () => {
    expect(validateMetadata({ ...validMetadata, authors: [''] }).ok).toBe(false);
    expect(validateMetadata({ ...validMetadata, title: 'x'.repeat(501) }).ok).toBe(false);
    expect(
      validateMetadata({ ...validMetadata, authors: Array(81).fill('Author') }).ok,
    ).toBe(false);
  });
});

describe('AI fallback metadata quality and merge', () => {
  it('treats a title and URL alone as insufficient metadata', () => {
    const metadata: Metadata = {
      title: 'Paper',
      authors: [],
      url: 'https://example.org/paper',
    };
    expect(metadataQualityScore(metadata)).toBe(1);
  });

  it('counts meaningful bibliography fields', () => {
    const metadata: Metadata = {
      title: 'Paper',
      authors: ['Ada Lovelace'],
      year: 2024,
      journal: 'Journal',
      doi: '10.1234/example',
    };
    expect(metadataQualityScore(metadata)).toBe(5);
  });

  it('fills only missing fields and preserves extractor values', () => {
    const extracted: Metadata = {
      title: 'Original page title',
      authors: [],
      year: 2023,
      url: 'https://publisher.example/paper',
    };
    const ai: Metadata = {
      title: 'Different AI title',
      authors: ['Ada Lovelace'],
      year: 2024,
      journal: 'Recovered Journal',
      doi: '10.1234/example',
    };

    const result = mergeMissingMetadata(extracted, ai);
    expect(result.metadata.title).toBe('Original page title');
    expect(result.metadata.year).toBe(2023);
    expect(result.metadata.url).toBe('https://publisher.example/paper');
    expect(result.metadata.authors).toEqual(['Ada Lovelace']);
    expect(result.metadata.journal).toBe('Recovered Journal');
    expect(result.addedFields).toEqual(['authors', 'journal', 'doi']);
  });
});
