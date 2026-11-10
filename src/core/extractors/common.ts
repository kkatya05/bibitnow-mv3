import type { Metadata } from '../types';

const DOI_RE = /10\.\d{4,9}\/[^\s"'<>]+/;

/** Drops empty values (undefined, '', []). */
export const defined = <T extends object>(o: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => (Array.isArray(v) ? v.length : v)),
  ) as Partial<T>;

/** The first argument wins; empty fields are filled from the following ones. */
export const merge = (...parts: Partial<Metadata>[]): Partial<Metadata> =>
  Object.assign({}, ...parts.reverse());

/** "Petrov, Ivan" → "Ivan Petrov"; names without a comma are kept. */
export const normalizeAuthor = (a: string): string =>
  a.trim().replace(/^([^,]+),\s*(.+)$/, '$2 $1');

export const yearOf = (v: unknown): number | undefined => {
  const m = String(v ?? '').match(/\d{4}/);
  return m ? Number(m[0]) : undefined;
};

export const doiOf = (v: unknown): string | undefined =>
  String(v ?? '')
    .match(DOI_RE)?.[0]
    .replace(/[.,;]+$/, '');
