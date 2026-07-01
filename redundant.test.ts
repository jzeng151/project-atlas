import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

// Spy on putRecord/deleteRecord BEFORE wire.ts imports them.
import * as dbmod from './src/persist/db';
const putSpy = vi.spyOn(dbmod, 'putRecord');
const delSpy = vi.spyOn(dbmod, 'deleteRecord');

import { initPersistence, applyUniverseData } from './src/persist/wire';
import { useGraph } from './src/state/store';
import { useItems } from './src/state/items';
import { LOCAL_OWNER, type Body, type Galaxy } from './src/model/types';
import { loadAll } from './src/persist/db';

describe('applyUniverseData redundant writes', () => {
  it('counts puts/deletes fired by the subscription after replaceAll', async () => {
    await initPersistence(); // seeds DB + wires subscriptions

    const before = await loadAll();
    const oldRecordCount =
      before.galaxies.length + before.bodies.length + before.edges.length + before.items.length;

    // Build a small restore payload: 1 galaxy, 1 body, 0 edges, 0 items.
    const gal: Galaxy = before.galaxies[0];
    const restoreBody: Body = {
      id: 'restore-body', ownerId: LOCAL_OWNER, galaxyId: gal.id, title: 'R',
      description: '', size: 0.5, mastery: 0, masterySource: 'self-rated',
      evidenceCount: 0, lastTouched: null, lastAssessed: null, notes: '', edges: [], status: 'confirmed',
    };
    const data = { galaxies: [gal], bodies: [restoreBody], edges: [], items: [] };
    const newRecordCount = data.galaxies.length + data.bodies.length + data.edges.length + data.items.length;

    putSpy.mockClear();
    delSpy.mockClear();

    await applyUniverseData(data);
    // allow microtask-queued void putRecord/deleteRecord to flush
    await new Promise((r) => setTimeout(r, 50));

    console.log('OLD in-memory record count (M):', oldRecordCount);
    console.log('NEW record count (N):', newRecordCount);
    console.log('putRecord calls AFTER replaceAll (subscription only):', putSpy.mock.calls.length);
    console.log('deleteRecord calls AFTER replaceAll (subscription only):', delSpy.mock.calls.length);

    // Final DB state must be correct regardless.
    const after = await loadAll();
    expect(after.bodies.find((b) => b.id === 'restore-body')).toBeTruthy();
    expect(after.galaxies.length).toBe(1);

    // Claim: subscription redundantly puts all N new records.
    expect(putSpy.mock.calls.length).toBe(newRecordCount);
    // And deletes all old ids not present in new (M minus any id overlap).
    expect(delSpy.mock.calls.length).toBeGreaterThan(0);
  });
});
