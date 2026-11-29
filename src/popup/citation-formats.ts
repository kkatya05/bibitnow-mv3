import type { Metadata } from '../core/types';
import { toBibtex } from '../core/formatters/bibtex';

/** Popup-level format adapters. Core BibTeX continues to be owned by participant A. */
export type CitationFormat = 'bibtex' | 'ris' | 'endnote';

export const CITATION_FORMATS: ReadonlyArray<{
  id: CitationFormat;
  label: string;
  extension: string;
}> = [
  { id: 'bibtex', label: 'BibTeX', extension: 'bib' },
  { id: 'ris', label: 'RIS', extension: 'ris' },
  { id: 'endnote', label: 'EndNote', extension: 'enw' },
];

/** Strip line breaks from page-sourced values, so they cannot create fake tags. */
function field(value: string | number | undefined): string {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function risType(type: Metadata['type']): string {
  switch (type) {
    case 'article': return 'JOUR';
    case 'inproceedings': return 'CONF';
    case 'book': return 'BOOK';
    default: return 'GEN';
  }
}

function endnoteType(type: Metadata['type']): string {
  switch (type) {
    case 'article': return 'Journal Article';
    case 'inproceedings': return 'Conference Paper';
    case 'book': return 'Book';
    default: return 'Generic';
  }
}

function pushLine(lines: string[], prefix: string, value: string | number | undefined): void {
  const clean = field(value);
  if (clean) lines.push(prefix + clean);
}

/** RIS: independent repeated AU tags, explicit ER terminator. */
export function toRis(metadata: Metadata): string {
  const lines = ['TY  - ' + risType(metadata.type)];
  pushLine(lines, 'TI  - ', metadata.title);
  for (const author of metadata.authors) pushLine(lines, 'AU  - ', author);
  pushLine(lines, 'PY  - ', metadata.year);
  pushLine(lines, 'JO  - ', metadata.journal);
  pushLine(lines, 'T2  - ', metadata.booktitle);
  pushLine(lines, 'VL  - ', metadata.volume);
  pushLine(lines, 'IS  - ', metadata.issue);
  const pages = field(metadata.pages).split(/\s*[-–—]{1,2}\s*/);
  if (pages.length > 1) {
    pushLine(lines, 'SP  - ', pages[0]);
    pushLine(lines, 'EP  - ', pages[1]);
  } else {
    pushLine(lines, 'SP  - ', metadata.pages);
  }
  pushLine(lines, 'PB  - ', metadata.publisher);
  pushLine(lines, 'DO  - ', metadata.doi);
  pushLine(lines, 'UR  - ', metadata.url);
  lines.push('ER  - ');
  return lines.join('\r\n') + '\r\n';
}

/** EndNote tagged plain text, recognised by EndNote as .enw. */
export function toEndnote(metadata: Metadata): string {
  const lines = ['%0 ' + endnoteType(metadata.type)];
  pushLine(lines, '%T ', metadata.title);
  for (const author of metadata.authors) pushLine(lines, '%A ', author);
  pushLine(lines, '%D ', metadata.year);
  pushLine(lines, '%J ', metadata.journal);
  pushLine(lines, '%B ', metadata.booktitle);
  pushLine(lines, '%V ', metadata.volume);
  pushLine(lines, '%N ', metadata.issue);
  pushLine(lines, '%P ', metadata.pages);
  pushLine(lines, '%I ', metadata.publisher);
  pushLine(lines, '%R ', metadata.doi);
  pushLine(lines, '%U ', metadata.url);
  return lines.join('\n') + '\n';
}

export function formatCitation(metadata: Metadata, format: CitationFormat): string {
  if (format === 'ris') return toRis(metadata);
  if (format === 'endnote') return toEndnote(metadata);
  return toBibtex(metadata) + '\n';
}

export function citationExtension(format: CitationFormat): string {
  return CITATION_FORMATS.find((item) => item.id === format)?.extension ?? 'bib';
}

export function incompleteFields(metadata: Metadata): string[] {
  const missing: string[] = [];
  if (!metadata.title.trim()) missing.push('title');
  if (metadata.authors.length === 0) missing.push('authors');
  if (metadata.year === undefined) missing.push('year');
  return missing;
}
