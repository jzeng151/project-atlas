import { useGraph } from '../state/store';
import { useItems } from '../state/items';
import { useFlags } from '../state/flags';
import { SEED_BODIES, SEED_EDGES, SEED_GALAXIES } from '../model/seed';
import { SEED_ITEMS } from '../model/seedItems';
import { deleteRecord, loadAll, putRecord, replaceAll, type StoreName, type UniverseData } from './db';
import type { AssessmentItem, Body, Edge, Galaxy } from '../model/types';

/** A lost write must never be silent — memory looks saved, disk disagrees. */
function reportWriteFailure(store: StoreName, error: unknown): void {
  console.error(`Mind Atlas: persistence write to "${store}" failed`, error);
  useFlags.getState().setPersistError('A save failed — recent changes may not survive a reload. Export a backup.');
}

const byId = <T extends { id: string }>(items: T[]): Record<string, T> =>
  Object.fromEntries(items.map((i) => [i.id, i]));

/**
 * THE write-through choke point. Every durable mutation in the app — graph
 * CRUD, assessment writes, item drafts/approvals/history — flows through the
 * two zustand stores, and these subscriptions diff record maps by identity
 * (updates are immutable) and mirror each change into IndexedDB. Session
 * state (nav, encounter, flags, magnify) is deliberately not persisted.
 */
function diffAndPersist<T extends Galaxy | Body | Edge | AssessmentItem>(
  store: StoreName,
  prev: Record<string, T>,
  next: Record<string, T>,
): void {
  if (prev === next) return;
  for (const [id, rec] of Object.entries(next)) {
    if (prev[id] !== rec) putRecord(store, rec).catch((e: unknown) => reportWriteFailure(store, e));
  }
  for (const id of Object.keys(prev)) {
    if (!(id in next)) deleteRecord(store, id).catch((e: unknown) => reportWriteFailure(store, e));
  }
}

/** Push imported/restored data into both in-memory stores AND IndexedDB. */
export async function applyUniverseData(data: UniverseData): Promise<void> {
  await replaceAll(data);
  useGraph.getState().replaceUniverse(data);
  useItems.getState().replaceItems(data.items);
}

/**
 * Boot: hydrate from IndexedDB (seeding it on first run), then start the
 * write-through. ensureGalaxyLoaded — which every dive already awaits — now
 * resolves when hydration completes, exactly the seam Phase 1 reserved.
 */
export function initPersistence(): Promise<void> {
  // Snapshot at boot: anything that differs from this when hydration lands was
  // mutated during the window and must win over the DB snapshot.
  const bootGraph = useGraph.getState();
  const bootItems = useItems.getState();

  const mergeWindow = <T extends Galaxy | Body | Edge | AssessmentItem>(
    fromDb: Record<string, T>,
    atBoot: Record<string, T>,
    now: Record<string, T>,
  ): Record<string, T> => {
    const out = { ...fromDb };
    for (const [id, rec] of Object.entries(now)) {
      if (rec !== atBoot[id]) out[id] = rec;
    }
    return out;
  };

  const hydration = (async () => {
    const data = await loadAll();
    const empty = data.galaxies.length === 0 && data.bodies.length === 0 && data.items.length === 0;
    let persisted: { galaxies: Record<string, Galaxy>; bodies: Record<string, Body>; edges: Record<string, Edge>; items: Record<string, AssessmentItem> };
    if (empty) {
      await replaceAll({ galaxies: SEED_GALAXIES, bodies: SEED_BODIES, edges: SEED_EDGES, items: SEED_ITEMS });
      // The in-memory stores already hold the seed (plus any window mutations).
      persisted = { galaxies: byId(SEED_GALAXIES), bodies: byId(SEED_BODIES), edges: byId(SEED_EDGES), items: byId(SEED_ITEMS) };
    } else {
      persisted = { galaxies: byId(data.galaxies), bodies: byId(data.bodies), edges: byId(data.edges), items: byId(data.items) };
      const nowGraph = useGraph.getState();
      const nowItems = useItems.getState();
      useGraph.setState({
        galaxies: mergeWindow(persisted.galaxies, bootGraph.galaxies, nowGraph.galaxies),
        bodies: mergeWindow(persisted.bodies, bootGraph.bodies, nowGraph.bodies),
        edges: mergeWindow(persisted.edges, bootGraph.edges, nowGraph.edges),
      });
      useItems.setState({ items: mergeWindow(persisted.items, bootItems.items, nowItems.items) });
    }
    // Flush anything mutated during the hydration window (subscriptions only
    // see future sets), then start the write-through.
    let prevGraph = useGraph.getState();
    let prevItems = useItems.getState();
    diffAndPersist('galaxies', persisted.galaxies, prevGraph.galaxies);
    diffAndPersist('bodies', persisted.bodies, prevGraph.bodies);
    diffAndPersist('edges', persisted.edges, prevGraph.edges);
    diffAndPersist('items', persisted.items, prevItems.items);
    useGraph.subscribe((s) => {
      diffAndPersist('galaxies', prevGraph.galaxies, s.galaxies);
      diffAndPersist('bodies', prevGraph.bodies, s.bodies);
      diffAndPersist('edges', prevGraph.edges, s.edges);
      prevGraph = s;
    });
    useItems.subscribe((s) => {
      diffAndPersist('items', prevItems.items, s.items);
      prevItems = s;
    });
  })();
  useGraph.setState({ ensureGalaxyLoaded: () => hydration });
  return hydration;
}
