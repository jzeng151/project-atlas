import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

/**
 * The pre-hydration window: a mutation made between boot and hydration must
 * survive in memory AND reach IndexedDB — on first run (empty DB) and for a
 * returning user (non-empty DB snapshot must not clobber it). Each scenario
 * needs a fresh module graph (zustand stores + db singleton), hence
 * vi.resetModules + dynamic imports.
 */

async function freshModules() {
  vi.resetModules();
  (globalThis as unknown as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
  const db = await import('./db');
  const wire = await import('./wire');
  const store = await import('../state/store');
  return { db, wire, store };
}

describe('pre-hydration mutation window', () => {
  it('first run (empty DB): an early write reaches the DB via the post-hydration flush', async () => {
    const { db, wire, store } = await freshModules();
    const hydration = wire.initPersistence();
    store.useGraph.getState().applyAssessmentResult('ml-backprop', true, 'EARLY-CLICK');
    await hydration;
    expect(store.useGraph.getState().bodies['ml-backprop'].lastAssessed).toBe('EARLY-CLICK');
    expect((await db.loadAll()).bodies.find((b) => b.id === 'ml-backprop')?.lastAssessed).toBe('EARLY-CLICK');
  });

  it('returning user: a window mutation wins over the stale DB snapshot and persists', async () => {
    const { db, wire, store } = await freshModules();
    const { SEED_BODIES, SEED_EDGES, SEED_GALAXIES } = await import('../model/seed');
    const { SEED_ITEMS } = await import('../model/seedItems');
    await db.replaceAll({
      galaxies: SEED_GALAXIES,
      bodies: SEED_BODIES.map((b) => (b.id === 'ml-backprop' ? { ...b, lastAssessed: 'DB-OLD', mastery: 0.42 } : b)),
      edges: SEED_EDGES,
      items: SEED_ITEMS,
    });

    const hydration = wire.initPersistence();
    store.useGraph.getState().applyAssessmentResult('ml-backprop', true, 'WINDOW-CLICK');
    await hydration;

    const body = store.useGraph.getState().bodies['ml-backprop'];
    expect(body.lastAssessed).toBe('WINDOW-CLICK'); // not clobbered by the DB snapshot
    expect((await db.loadAll()).bodies.find((b) => b.id === 'ml-backprop')?.lastAssessed).toBe('WINDOW-CLICK');
    // Untouched records still hydrate from the DB normally.
    expect(store.useGraph.getState().bodies['mu-intervals']).toBeTruthy();
  });
});
