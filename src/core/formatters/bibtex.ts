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
export const escapeTex = (s: string): string =>
  s.replace(/[\\&%$#_{}~^]/g, (c) => TEX[c]);

/** Words with a Latin capital (except an ordinary capital of the first word) get {braces} against case changes. */
export const protectCaps = (s: string): string =>
  s.replace(/\S+/g, (w, i: number) =>
    /[A-Z]/.test(i ? w : w.slice(1)) ? `{${w}}` : w,
  );

const RU = [
  'a',
  'b',
  'v',
  'g',
  'd',
  'e',
  'zh',
  'z',
  'i',
  'y',
  'k',
  'l',
  'm',
  'n',
  'o',
  'p',
  'r',
  's',
  't',
  'u',
  'f',
  'kh',
  'ts',
  'ch',
  'sh',
  'shch',
  '',
  'y',
  '',
  'e',
  'yu',
  'ya',
];
const ascii = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[а-яё]/g, (c) => (c === 'ё' ? 'e' : RU[c.charCodeAt(0) - 1072]))
    .normalize('NFD')
    .replace(/[^a-z0-9 ]/g, '');

const surnameOf = (a: string): string =>
  a.includes(',') ? a.split(',')[0] : (a.trim().split(/\s+/).pop() ?? '');

/** Key "surname+year+word" (petrov2024parsing); a clash gets a suffix a, b, ... */
export function makeKey(m: Metadata, taken: Set<string> = new Set()): string {
  const surname =
    ascii(surnameOf(m.authors[0] ?? '')).replace(/ /g, '') || 'anon';
  const word = ascii(m.title).match(/[a-z]{4,}/)?.[0] ?? '';
  const base = `${surname}${m.year ?? ''}${word}`;
  let key = base;
  for (let i = 0; taken.has(key); i++)
    key = base + String.fromCharCode(97 + (i % 26));
  taken.add(key);
  return key;
}

/** Metadata → BibTeX entry. For a list of entries share one `taken` Set so that keys stay unique. */
export function toBibtex(m: Metadata, taken?: Set<string>): string {
  const fields: Record<string, string | undefined> = {
    author: m.authors.map(escapeTex).join(' and '),
    title: protectCaps(escapeTex(m.title)),
    journal: m.journal && escapeTex(m.journal),
    booktitle: m.booktitle && escapeTex(m.booktitle),
    year: m.year?.toString(),
    volume: m.volume,
    number: m.issue,
    pages: m.pages?.replace(/[-–—]+/g, '--'),
    publisher: m.publisher && escapeTex(m.publisher),
    doi: m.doi,
    url: m.url,
  };
  const body = Object.entries(fields)
    .filter(([, v]) => v)
    .map(([k, v]) => `  ${k} = {${v}}`)
    .join(',\n');
  return `@${m.type ?? 'misc'}{${makeKey(m, taken)},\n${body}\n}`;
}
