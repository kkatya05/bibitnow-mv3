import { describe, expect, it } from 'vitest';
import { buildBibExport } from '../src/core/bib-export';
import type { SavedRecord } from '../src/core/storage';

const record = (id: string, title = 'Research paper'): SavedRecord => ({
  id,
  metadata: {
    title,
    authors: ['Ada Lovelace'],
    year: 2024,
    type: 'article',
    journal: 'Test Journal',
  },
  createdAt: '2026-11-16T00:00:00.000Z',
  updatedAt: '2026-11-16T00:00:00.000Z',
});

describe('BibTeX export', () => {
  it('returns empty content when there are no saved records', () => {
    expect(buildBibExport([])).toEqual({ content: '', count: 0, duplicateKeys: [] });
  });

  it('produces a BibTeX entry from a saved metadata record', () => {
    const result = buildBibExport([record('1')]);
    expect(result.count).toBe(1);
    expect(result.content).toContain('@article{lovelace2024research,');
    expect(result.content).toContain('journal = {Test Journal}');
    expect(result.duplicateKeys).toEqual([]);
  });

  it('warns about base-key collisions and exports unique suffixed keys', () => {
    const result = buildBibExport([record('1'), record('2')]);
    expect(result.count).toBe(2);
    expect(result.duplicateKeys).toEqual(['lovelace2024research']);
    expect(result.content).toContain('@article{lovelace2024research,');
    expect(result.content).toContain('@article{lovelace2024researcha,');
  });

  it('keeps each saved citation separate', () => {
    const result = buildBibExport([record('1', 'Research paper'), record('2', 'Another study')]);
    expect(result.content.match(/@article\{/g)).toHaveLength(2);
    expect(result.content.endsWith('\n')).toBe(true);
  });
});
