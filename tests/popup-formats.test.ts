import { describe, expect, it } from 'vitest';
import { toRis, toEndnote, formatCitation, incompleteFields, citationExtension } from '../src/popup/citation-formats';
import type { Metadata } from '../src/core/types';

const sample: Metadata = {
  title: 'Optical communications using orbital angular momentum beams',
  authors: ['A. E. Willner', 'H. Huang'],
  year: 2015,
  journal: 'Advances in Optics and Photonics',
  volume: '7',
  issue: '1',
  pages: '66–106',
  doi: '10.1364/AOP.7.000066',
  url: 'https://opg.optica.org/aop/abstract.cfm?URI=aop-7-1-66',
  type: 'article',
};

describe('citation preview formats', () => {
  it('exports valid RIS with all authors, pages and end marker', () => {
    const text = toRis(sample);
    expect(text).toContain('TY  - JOUR\r\n');
    expect(text).toContain('AU  - A. E. Willner\r\nAU  - H. Huang');
    expect(text).toContain('SP  - 66\r\nEP  - 106');
    expect(text).toContain('ER  - \r\n');
  });
  it('exports EndNote tagged plain text with all authors', () => {
    const text = toEndnote(sample);
    expect(text).toContain('%0 Journal Article');
    expect(text).toContain('%A A. E. Willner\n%A H. Huang');
    expect(text).toContain('%D 2015');
    expect(text).toContain('%R 10.1364/AOP.7.000066');
  });
  it('does not let untrusted line breaks inject citation fields', () => {
    expect(toRis({ ...sample, title: 'Paper\nAU  - Fake' })).toContain('TI  - Paper AU - Fake');
    expect(toRis({ ...sample, title: 'Paper\nAU  - Fake' }).match(/AU {2}- /g)).toHaveLength(2);
  });
  it('selects the matching file format and extension', () => {
    expect(formatCitation(sample, 'bibtex')).toContain('@article{');
    expect(formatCitation(sample, 'ris')).toContain('TY  - JOUR');
    expect(formatCitation(sample, 'endnote')).toContain('%0 Journal Article');
    expect(citationExtension('ris')).toBe('ris');
    expect(citationExtension('endnote')).toBe('enw');
  });
  it('warns about missing required fields without inventing values', () => {
    expect(incompleteFields({ title: 'Page', authors: [] })).toEqual(['authors', 'year']);
    expect(incompleteFields(sample)).toEqual([]);
  });
});
