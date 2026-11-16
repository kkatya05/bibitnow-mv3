import type { Metadata } from './types';

const RECORDS_KEY = 'bibitnow.records.v1';

export interface SavedRecord {
  id: string;
  metadata: Metadata;
  createdAt: string;
  updatedAt: string;
}

function isSavedRecord(value: unknown): value is SavedRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<SavedRecord>;
  return (
    typeof record.id === 'string' &&
    !!record.metadata &&
    typeof record.metadata === 'object' &&
    typeof record.metadata.title === 'string' &&
    Array.isArray(record.metadata.authors) &&
    record.metadata.authors.every((author) => typeof author === 'string') &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string'
  );
}

/** Returns all saved citations, ignoring malformed entries from an old/corrupt store. */
export async function listRecords(): Promise<SavedRecord[]> {
  const result = await chrome.storage.local.get(RECORDS_KEY);
  const value: unknown = result[RECORDS_KEY];
  if (!Array.isArray(value)) return [];
  return value.filter(isSavedRecord);
}

/** Adds a citation to local extension storage and returns the persisted record. */
export async function saveRecord(metadata: Metadata): Promise<SavedRecord> {
  if (!metadata.title.trim() || !Array.isArray(metadata.authors) || !metadata.authors.every((author) => typeof author === 'string')) {
    throw new Error('A citation needs a title and a valid authors array before saving.');
  }
  const records = await listRecords();
  const now = new Date().toISOString();
  const record: SavedRecord = {
    id: crypto.randomUUID(),
    metadata: structuredClone(metadata),
    createdAt: now,
    updatedAt: now,
  };
  await chrome.storage.local.set({ [RECORDS_KEY]: [...records, record] });
  return record;
}

/** Removes a citation by its stable ID. Returns true when a record was removed. */
export async function deleteRecord(id: string): Promise<boolean> {
  const records = await listRecords();
  const remaining = records.filter((record) => record.id !== id);
  if (remaining.length === records.length) return false;
  await chrome.storage.local.set({ [RECORDS_KEY]: remaining });
  return true;
}
