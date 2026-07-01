import type { UniverseData } from './db';

/**
 * JSON backup of the whole universe. Import is full-replace (the staging area
 * is for external importers; this is restore). Validation is structural —
 * enough to reject the wrong file, not a full schema.
 */

const EXPORT_VERSION = 1;

export function serializeUniverse(data: UniverseData, exportedAt: string): string {
  return JSON.stringify({ version: EXPORT_VERSION, exportedAt, ...data }, null, 2);
}

export function parseUniverseExport(json: string): UniverseData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Not valid JSON');
  }
  const file = parsed as Record<string, unknown>;
  if (file.version !== EXPORT_VERSION) throw new Error(`Unsupported export version: ${String(file.version)}`);
  const out: UniverseData = { galaxies: [], bodies: [], edges: [], items: [] };
  for (const key of ['galaxies', 'bodies', 'edges', 'items'] as const) {
    const arr = file[key];
    if (!Array.isArray(arr)) throw new Error(`Missing "${key}" array`);
    for (const rec of arr) {
      if (typeof rec !== 'object' || rec === null || typeof (rec as { id?: unknown }).id !== 'string') {
        throw new Error(`Record in "${key}" is missing a string id`);
      }
    }
    out[key] = arr;
  }
  for (const b of out.bodies) {
    if (typeof b.galaxyId !== 'string') throw new Error(`Body ${b.id} is missing galaxyId`);
  }
  for (const i of out.items) {
    if (typeof i.bodyId !== 'string') throw new Error(`Item ${i.id} is missing bodyId`);
  }
  return out;
}
