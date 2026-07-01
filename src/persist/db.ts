import { openDB, type IDBPDatabase } from 'idb';
import type { AssessmentItem, Body, Edge, Galaxy } from '../model/types';

/**
 * Local-first persistence. Four object stores keyed by id, mirroring the
 * in-memory stores one-to-one — hydrate on boot, write through on mutation.
 * A sync backend later replaces this module, not the data model.
 */

export interface UniverseData {
  galaxies: Galaxy[];
  bodies: Body[];
  edges: Edge[];
  items: AssessmentItem[];
}

const DB_NAME = 'mind-atlas';
const VERSION = 1;
const STORES = ['galaxies', 'bodies', 'edges', 'items'] as const;
export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, VERSION, {
    upgrade(d) {
      for (const s of STORES) {
        if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      }
    },
  });
  return dbPromise;
}

export async function loadAll(): Promise<UniverseData> {
  const d = await db();
  const [galaxies, bodies, edges, items] = await Promise.all([
    d.getAll('galaxies'),
    d.getAll('bodies'),
    d.getAll('edges'),
    d.getAll('items'),
  ]);
  return { galaxies, bodies, edges, items };
}

export async function putRecord(store: StoreName, value: Galaxy | Body | Edge | AssessmentItem): Promise<void> {
  await (await db()).put(store, value);
}

export async function deleteRecord(store: StoreName, id: string): Promise<void> {
  await (await db()).delete(store, id);
}

/** Full replace — backup restore and first-boot seeding. */
export async function replaceAll(data: UniverseData): Promise<void> {
  const d = await db();
  const tx = d.transaction([...STORES], 'readwrite');
  await Promise.all(STORES.map((s) => tx.objectStore(s).clear()));
  for (const g of data.galaxies) void tx.objectStore('galaxies').put(g);
  for (const b of data.bodies) void tx.objectStore('bodies').put(b);
  for (const e of data.edges) void tx.objectStore('edges').put(e);
  for (const i of data.items) void tx.objectStore('items').put(i);
  await tx.done;
}
