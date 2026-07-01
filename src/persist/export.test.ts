import { describe, expect, it } from 'vitest';
import { parseUniverseExport, serializeUniverse } from './export';
import { SEED_BODIES, SEED_EDGES, SEED_GALAXIES } from '../model/seed';
import { SEED_ITEMS } from '../model/seedItems';

const data = { galaxies: SEED_GALAXIES, bodies: SEED_BODIES, edges: SEED_EDGES, items: SEED_ITEMS };

describe('universe export/import', () => {
  it('round-trips losslessly', () => {
    const json = serializeUniverse(data, '2026-06-12T00:00:00Z');
    expect(parseUniverseExport(json)).toEqual(data);
  });

  it('rejects wrong versions and malformed files', () => {
    expect(() => parseUniverseExport('{')).toThrow(/JSON/);
    expect(() => parseUniverseExport('{"version":2}')).toThrow(/version/);
    expect(() => parseUniverseExport('{"version":1,"galaxies":[],"bodies":[],"edges":[]}')).toThrow(/items/);
    expect(() =>
      parseUniverseExport('{"version":1,"galaxies":[{"title":"no id"}],"bodies":[],"edges":[],"items":[]}'),
    ).toThrow(/id/);
    expect(() =>
      parseUniverseExport('{"version":1,"galaxies":[],"bodies":[{"id":"b"}],"edges":[],"items":[]}'),
    ).toThrow(/galaxyId/);
  });
});
