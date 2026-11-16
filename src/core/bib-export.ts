import { makeKey, toBibtex } from './formatters/bibtex';
import type { SavedRecord } from './storage';

export interface BibExport {
  content: string;
  count: number;
  duplicateKeys: string[];
}

/**
 * Export all records via A's existing BibTeX formatter.
 * Detect colliding base keys and ensure unique output keys using a shared Set.
 */
export function buildBibExport(records: readonly SavedRecord[]): BibExport {
  const seen = new Set<string>();
  const duplicateKeys = new Set<string>();
  const taken = new Set<string>();

  const entries = records.map(({ metadata }) => {
    const baseKey = makeKey(metadata);
    if (seen.has(baseKey)) duplicateKeys.add(baseKey);
    seen.add(baseKey);
    return toBibtex(metadata, taken);
  });

  return {
    content: entries.length ? `${entries.join('\n\n')}\n` : '',
    count: entries.length,
    duplicateKeys: [...duplicateKeys],
  };
}
