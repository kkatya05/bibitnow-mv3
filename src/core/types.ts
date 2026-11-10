export type CitationType = 'article' | 'inproceedings' | 'book' | 'misc';

/**
 * Metadata contract v1, shared by extractors, formatters, popup and the AI fallback.
 * - authors: display form "First Last" (a source's "Last, First" is flipped by extractors).
 * - year: four-digit number; pages: raw range such as "15–23" (formatters normalize dashes).
 */
export interface Metadata {
  title: string;
  authors: string[];
  year?: number;
  journal?: string;
  booktitle?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  doi?: string;
  url?: string;
  type?: CitationType;
}
