import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Metadata } from '../src/core/types';
import { deleteRecord, listRecords, saveRecord } from '../src/core/storage';

const store: Record<string, unknown> = {};
const local = {
  get: vi.fn(async (key: string) => ({ [key]: store[key] })),
  set: vi.fn(async (items: Record<string, unknown>) => {
    Object.assign(store, items);
  }),
};

const metadata: Metadata = {
  title: 'A test article',
  authors: ['Ada Lovelace'],
  year: 2024,
  doi: '10.1000/example',
};

describe('citation storage', () => {
  beforeEach(() => {
    for (const key of Object.keys(store)) delete store[key];
    vi.clearAllMocks();
    vi.stubGlobal('chrome', { storage: { local } });
  });

  it('returns an empty list when no citations have been saved', async () => {
    await expect(listRecords()).resolves.toEqual([]);
  });

  it('saves and lists a citation with a stable ID and timestamps', async () => {
    const saved = await saveRecord(metadata);
    const records = await listRecords();

    expect(saved.id).toBeTruthy();
    expect(saved.createdAt).toBe(saved.updatedAt);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ id: saved.id, metadata });
  });

  it('does not keep a reference to the caller metadata object', async () => {
    const input = { ...metadata, authors: [...metadata.authors] };
    await saveRecord(input);
    input.authors.push('Changed later');

    const records = await listRecords();
    expect(records[0].metadata.authors).toEqual(['Ada Lovelace']);
  });

  it('deletes a citation by ID and reports whether it existed', async () => {
    const saved = await saveRecord(metadata);

    await expect(deleteRecord(saved.id)).resolves.toBe(true);
    await expect(listRecords()).resolves.toEqual([]);
    await expect(deleteRecord(saved.id)).resolves.toBe(false);
  });

  it('ignores malformed values in storage', async () => {
    store['bibitnow.records.v1'] = [{ id: 3 }, null, 'bad'];
    await expect(listRecords()).resolves.toEqual([]);
  });
});
