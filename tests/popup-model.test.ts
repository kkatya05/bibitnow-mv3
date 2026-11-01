import { describe, expect, it } from 'vitest';
import { makeDemoMetadata, metadataFields, metadataFromPageInfo } from '../src/popup/model';

describe('popup metadata preview', () => {
  it('provides complete sample fields for UI preview', () => {
    const data = makeDemoMetadata();
    expect(data.title).toContain('demo');
    expect(data.authors).toHaveLength(2);
    expect(metadataFields(data).find((field) => field.label === 'Year')?.value).toBe('2024');
  });

  it('does not invent bibliographic fields when inspecting a real page', () => {
    const metadata = metadataFromPageInfo({ title: '  My article  ', url: 'https://example.org/article' });
    expect(metadata).toEqual({
      title: 'My article',
      authors: [],
      url: 'https://example.org/article',
    });
    const fields = metadataFields(metadata);
    expect(fields.find((field) => field.label === 'DOI')?.value).toBe('');
    expect(fields.find((field) => field.label === 'Authors')?.value).toBe('');
  });

  it('handles missing page titles such as Chrome PDF viewer pages', () => {
    const metadata = metadataFromPageInfo({ title: '', url: 'https://arxiv.org/pdf/1234.56789' });
    expect(metadata.title).toBe('');
    expect(metadata.url).toContain('/pdf/');
  });
});
