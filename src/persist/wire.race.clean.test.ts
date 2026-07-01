import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

// Each case runs in a FRESH module graph via vi.resetModules + dynamic import,
// and a fresh IndexedDB. This removes the cross-test contamination present in
// the reviewer's wire.race.repro.test.ts (shared zustand singleton + shared
// dbPromise + live subscriptions leaking between cases).

async function freshEnv(seedDb?: (putRecord: any, store: any) => Promise<void>) {
  vi.resetModules();
  const { IDBFactory } = await import('fake-indexeddb');
  (globalThis as any).indexedDB = new IDBFactory();
  const wire = await import('./wire');
  const db = await import('./db');
  const store = await import('../state/store');
  if (seedDb) await seedDb(db.putRecord, store);
  return { wire, db, store };
}

describe('CLEAN isolated reproduction', () => {
  it('MODE 1 (returning user): is the early write clobbered AND unpersisted?', async () => {
    const { wire, db, store } = await freshEnv(async (putRecord, s) => {
      const seedBody = s.useGraph.getState().bodies['ml-backprop'];
      await putRecord('bodies', { ...seedBody, lastAssessed: 'DB-ORIGINAL', mastery: 0.42 });
      for (const g of Object.values(s.useGraph.getState().galaxies)) await putRecord('galaxies', g);
      for (const b of Object.values(s.useGraph.getState().bodies) as any[]) {
        if (b.id !== 'ml-backprop') await putRecord('bodies', b);
      }
    });

    const hydration = wire.initPersistence();
    store.useGraph.getState().applyAssessmentResult('ml-backprop', true, 'USER-CLICK');
    const afterClick = store.useGraph.getState().bodies['ml-backprop'].lastAssessed;
    await hydration;
    const afterHydration = store.useGraph.getState().bodies['ml-backprop'].lastAssessed;
    const inDb = (await db.loadAll()).bodies.find((b: any) => b.id === 'ml-backprop')?.lastAssessed;

    console.log('[CLEAN MODE1] afterClick=%s afterHydration=%s inDb=%s', afterClick, afterHydration, inDb);
    // Report, do not assert — we want the ground truth printed.
    expect(afterClick).toBe('USER-CLICK');
  });

  it('MODE 2 (first run, truly empty DB): does the early write reach DB after subscribe?', async () => {
    const { wire, db, store } = await freshEnv();

    const hydration = wire.initPersistence();
    store.useGraph.getState().applyAssessmentResult('ml-backprop', true, 'FIRST-RUN-CLICK');
    await hydration;
    const inMemory = store.useGraph.getState().bodies['ml-backprop'].lastAssessed;
    const inDb = (await db.loadAll()).bodies.find((b: any) => b.id === 'ml-backprop')?.lastAssessed;

    console.log('[CLEAN MODE2] inMemory=%s inDb=%s', inMemory, inDb);
    expect(inMemory).toBe('FIRST-RUN-CLICK');
  });

  it('MODE 2b: write made AFTER hydration resolves is persisted (control)', async () => {
    const { wire, db, store } = await freshEnv();
    await wire.initPersistence();
    store.useGraph.getState().applyAssessmentResult('ml-backprop', true, 'POST-HYDRATION');
    await new Promise((r) => setTimeout(r, 10)); // let void putRecord settle
    const inDb = (await db.loadAll()).bodies.find((b: any) => b.id === 'ml-backprop')?.lastAssessed;
    console.log('[CLEAN MODE2b] inDb=%s', inDb);
    expect(inDb).toBe('POST-HYDRATION');
  });
});
