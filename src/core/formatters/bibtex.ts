import type { Metadata } from '../types';

const TEX: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '&': '\\&',
  '%': '\\%',
  $: '\\$',
  '#': '\\#',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
};

/** Escape LaTeX-special characters in a value before placing it in a BibTeX field. */
export const escapeTex = (s: string): string =>
  s.replace(/[\\&%$#_{}~^]/g, (c) => TEX[c]);

/** Words with a Latin capital (except an ordinary capital of the first word) get braces against case changes. */
export const protectCaps = (s: string): string =>
  s.replace(/\S+/g, (w, i: number) =>
    /[A-Z]/.test(i ? w : w.slice(1)) ? `{${w}}` : w,
  );

const RU = [
  'a', 'b', 'v', 'g', 'd', 'e', 'zh', 'z', 'i', 'y', 'k', 'l', 'm', 'n',
  'o', 'p', 'r', 's', 't', 'u', 'f', 'kh', 'ts', 'ch', 'sh', 'shch', '',
  'y', '', 'e', 'yu', 'ya',
];
const ascii = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[а-яё]/g, (c) => (c === 'ё' ? 'e' : RU[c.charCodeAt(0) - 1072]))
    .normalize('NFD')
    .replace(/[^a-z0-9 ]/g, '');

const surnameOf = (a: string): string =>
  a.includes(',') ? a.split(',')[0] : (a.trim().split(/\s+/).pop() ?? '');

/** Convert 0, 1, ... to a, b, ... z, aa, ab, ... */
const alphaSuffix = (index: number): string => {
  let n = index + 1;
  let suffix = '';
  while (n > 0) {
    n -= 1;
    suffix = String.fromCharCode(97 + (n % 26)) + suffix;
    n = Math.floor(n / 26);
  }
  return suffix;
};

/** Key "surname+year+word" (petrov2024parsing); clashes get a, b, ... suffix. */
export function makeKey(m: Metadata, taken: Set<string> = new Set()): string {
  const surname =
    ascii(surnameOf(m.authors[0] ?? '')).replace(/ /g, '') || 'anon';
  const word = ascii(m.title).match(/[a-z]{4,}/)?.[0] ?? '';
  const base = `${surname}${m.year ?? ''}${word}`;
  let key = base;
  for (let i = 0; taken.has(key); i += 1) {
    key = base + alphaSuffix(i);
  }
  taken.add(key);
  return key;
}

/** Metadata → BibTeX entry. For a list of entries share one `taken` Set so keys stay unique. */
export function toBibtex(m: Metadata, taken?: Set<string>): string {
  const pages = m.pages?.replace(/[-–—]+/g, '--');
  const fields: Record<string, string | undefined> = {
    author: m.authors.map(escapeTex).join(' and '),
    title: protectCaps(escapeTex(m.title)),
    journal: m.journal && escapeTex(m.journal),
    booktitle: m.booktitle && escapeTex(m.booktitle),
    year: m.year?.toString(),
    volume: m.volume && escapeTex(m.volume),
    number: m.issue && escapeTex(m.issue),
    pages: pages && escapeTex(pages),
    publisher: m.publisher && escapeTex(m.publisher),
    doi: m.doi && escapeTex(m.doi),
    url: m.url && escapeTex(m.url),
  };
  const body = Object.entries(fields)
    .filter(([, v]) => v)
    .map(([k, v]) => `  ${k} = {${v}}`)
    .join(',\n');
  return `@${m.type ?? 'misc'}{${makeKey(m, taken)},\n${body}\n}`;
}
