import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { initPersistence } from './wire';
import { loadAll } from './db';
import { useGraph } from '../state/store';
import { useItems } from '../state/items';
import { LOCAL_OWNER, type Body } from '../model/types';

describe('persistence write-through', () => {
  it('seeds an empty DB, then mirrors every durable mutation', async () => {
    await initPersistence();
    expect((await loadAll()).galaxies.length).toBeGreaterThan(0); // seeded

    // Assessment write → persisted body
    useGraph.getState().applyAssessmentResult('ml-backprop', true, '2026-06-12T01:00:00Z');
    let persisted = await loadAll();
    expect(persisted.bodies.find((b) => b.id === 'ml-backprop')?.lastAssessed).toBe('2026-06-12T01:00:00Z');

    // CRUD create + cascade delete → persisted
    const body: Body = {
      id: 'test-body',
      ownerId: LOCAL_OWNER,
      galaxyId: 'gal-ml',
      title: 'Test',
      description: '',
      size: 0.5,
      mastery: 0.1,
      masterySource: 'self-rated',
      evidenceCount: 0,
      lastTouched: null,
      lastAssessed: null,
      notes: '',
      edges: [],
      status: 'confirmed',
    };
    useGraph.getState().upsertBody(body);
    persisted = await loadAll();
    expect(persisted.bodies.find((b) => b.id === 'test-body')).toBeTruthy();

    useGraph.getState().deleteBody('test-body');
    persisted = await loadAll();
    expect(persisted.bodies.find((b) => b.id === 'test-body')).toBeUndefined();

    // Item approval flows through the same choke point
    useItems.getState().setStatus('item-bp-1', 'rejected');
    persisted = await loadAll();
    expect(persisted.items.find((i) => i.id === 'item-bp-1')?.status).toBe('rejected');
    useItems.getState().setStatus('item-bp-1', 'approved');
  });

  it('confirm and merge keep the staging contract', async () => {
    const candidate: Body = {
      id: 'cand-1',
      ownerId: LOCAL_OWNER,
      galaxyId: 'gal-ml',
      title: 'Candidate',
      description: '',
      size: 0.5,
      mastery: 0,
      masterySource: 'self-rated',
      evidenceCount: 0,
      lastTouched: null,
      lastAssessed: null,
      notes: 'from import',
      edges: [],
      status: 'candidate',
    };
    useGraph.getState().upsertBody(candidate);
    useGraph.getState().confirmBody('cand-1', '2026-06-12T02:00:00Z');
    expect(useGraph.getState().bodies['cand-1'].status).toBe('confirmed');
    useGraph.getState().deleteBody('cand-1');

    useGraph.getState().upsertBody({ ...candidate, id: 'cand-2' });
    useGraph.getState().mergeBody('cand-2', 'ml-backprop', '2026-06-12T02:00:00Z');
    expect(useGraph.getState().bodies['cand-2']).toBeUndefined();
    expect(useGraph.getState().bodies['ml-backprop'].notes).toContain('from import');
  });

  it('mergeBody dedupes the parallel edge created when candidate and target share a neighbor', () => {
    const base = useGraph.getState().bodies['ml-backprop'];
    useGraph.getState().upsertBody({ ...base, id: 'cand-3', title: 'C3', status: 'candidate' });
    useGraph.getState().importRecords({
      galaxies: [],
      bodies: [],
      edges: [
        { id: 'e-c3-n', source: 'cand-3', target: 'ml-chain-rule', type: 'linked', weight: 0.5, level: 'galaxy' },
        { id: 'e-t-n', source: 'ml-backprop', target: 'ml-chain-rule', type: 'linked', weight: 0.5, level: 'galaxy' },
      ],
    });
    useGraph.getState().mergeBody('cand-3', 'ml-backprop', '2026-06-12T03:00:00Z');
    const parallel = Object.values(useGraph.getState().edges).filter(
      (e) =>
        [e.source, e.target].sort().join() === ['ml-backprop', 'ml-chain-rule'].sort().join() && e.type === 'linked',
    );
    expect(parallel).toHaveLength(1);
  });
});
