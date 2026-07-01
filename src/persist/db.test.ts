import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { deleteRecord, loadAll, putRecord, replaceAll } from './db';
import { SEED_BODIES, SEED_EDGES, SEED_GALAXIES } from '../model/seed';
import { SEED_ITEMS } from '../model/seedItems';

const seed = { galaxies: SEED_GALAXIES, bodies: SEED_BODIES, edges: SEED_EDGES, items: SEED_ITEMS };

describe('IndexedDB layer', () => {
  it('replaceAll + loadAll round-trips, and writes/deletes stick', async () => {
    await replaceAll(seed);
    const loaded = await loadAll();
    expect(loaded.bodies).toHaveLength(SEED_BODIES.length);
    expect(loaded.galaxies.map((g) => g.id).sort()).toEqual(SEED_GALAXIES.map((g) => g.id).sort());

    const body = { ...SEED_BODIES[0], mastery: 0.123 };
    await putRecord('bodies', body);
    expect((await loadAll()).bodies.find((b) => b.id === body.id)?.mastery).toBe(0.123);

    await deleteRecord('bodies', body.id);
    expect((await loadAll()).bodies.find((b) => b.id === body.id)).toBeUndefined();

    await replaceAll(seed);
    expect((await loadAll()).bodies).toHaveLength(SEED_BODIES.length);
  });
});
