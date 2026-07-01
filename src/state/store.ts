import { create } from 'zustand';
import type { Body, Edge, Galaxy } from '../model/types';
import { SEED_BODIES, SEED_EDGES, SEED_GALAXIES } from '../model/seed';

const byId = <T extends { id: string }>(items: T[]): Record<string, T> =>
  Object.fromEntries(items.map((i) => [i.id, i]));

interface GraphStore {
  galaxies: Record<string, Galaxy>;
  bodies: Record<string, Body>;
  edges: Record<string, Edge>;
  /**
   * Persistence seam (Phase 5): components may read state synchronously only
   * for levels that have resolved through here. IndexedDB has no sync read
   * path, so the transition controller awaits this before committing a dive —
   * in Phase 1 it resolves instantly from the resident seed, and swapping in
   * async hydration later is additive, not a reshape.
   */
  ensureGalaxyLoaded: (galaxyId: string) => Promise<void>;
  /** The only path that earns light: one answered question = one evidence step. */
  applyAssessmentResult: (bodyId: string, correct: boolean, at: string) => void;
  upsertGalaxy: (galaxy: Galaxy) => void;
  /** Removes the galaxy, its bodies, and every edge touching them.
   *  (Caller cascades the bodies' items via useItems.removeForBodies.) */
  deleteGalaxy: (id: string) => void;
  upsertBody: (body: Body) => void;
  /** Removes the body and every edge touching it. (Caller cascades its items.) */
  deleteBody: (id: string) => void;
  /** Staging: candidate joins the universe. */
  confirmBody: (id: string, at: string) => void;
  /** Staging: fold a candidate's notes into an existing body, re-point its edges. */
  mergeBody: (candidateId: string, targetId: string, at: string) => void;
  /** Bulk arrival from importers — everything lands as already shaped records. */
  importRecords: (records: { galaxies: Galaxy[]; bodies: Body[]; edges: Edge[] }) => void;
  /** Backup restore: full replace. */
  replaceUniverse: (records: { galaxies: Galaxy[]; bodies: Body[]; edges: Edge[] }) => void;
}

/** Per-answer mastery step: each result pulls mastery toward 1 or 0 by this fraction. */
const ASSESSMENT_STEP = 0.15;

export const useGraph = create<GraphStore>((set) => ({
  galaxies: byId(SEED_GALAXIES),
  bodies: byId(SEED_BODIES),
  edges: byId(SEED_EDGES),
  ensureGalaxyLoaded: async () => {},
  applyAssessmentResult: (bodyId, correct, at) =>
    set((s) => {
      const b = s.bodies[bodyId];
      if (!b) return s;
      const target = correct ? 1 : 0;
      const mastery = Math.min(1, Math.max(0, b.mastery + ASSESSMENT_STEP * (target - b.mastery)));
      return {
        bodies: {
          ...s.bodies,
          [bodyId]: {
            ...b,
            mastery,
            masterySource: 'assessment-derived',
            evidenceCount: b.evidenceCount + 1,
            lastAssessed: at,
            lastTouched: at,
          },
        },
      };
    }),
  upsertGalaxy: (galaxy) => set((s) => ({ galaxies: { ...s.galaxies, [galaxy.id]: galaxy } })),
  deleteGalaxy: (id) =>
    set((s) => {
      const galaxies = { ...s.galaxies };
      delete galaxies[id];
      const deadBodies = new Set(Object.values(s.bodies).filter((b) => b.galaxyId === id).map((b) => b.id));
      const bodies = Object.fromEntries(Object.entries(s.bodies).filter(([bid]) => !deadBodies.has(bid)));
      const edges = Object.fromEntries(
        Object.entries(s.edges).filter(
          ([, e]) => e.source !== id && e.target !== id && !deadBodies.has(e.source) && !deadBodies.has(e.target),
        ),
      );
      return { galaxies, bodies, edges };
    }),
  upsertBody: (body) => set((s) => ({ bodies: { ...s.bodies, [body.id]: body } })),
  deleteBody: (id) =>
    set((s) => {
      const bodies = { ...s.bodies };
      delete bodies[id];
      const edges = Object.fromEntries(
        Object.entries(s.edges).filter(([, e]) => e.source !== id && e.target !== id),
      );
      return { bodies, edges };
    }),
  confirmBody: (id, at) =>
    set((s) =>
      s.bodies[id]
        ? { bodies: { ...s.bodies, [id]: { ...s.bodies[id], status: 'confirmed', lastTouched: at } } }
        : s,
    ),
  mergeBody: (candidateId, targetId, at) =>
    set((s) => {
      const candidate = s.bodies[candidateId];
      const target = s.bodies[targetId];
      if (!candidate || !target || candidate.status !== 'candidate') return s;
      const bodies = { ...s.bodies };
      delete bodies[candidateId];
      const notes = [target.notes, candidate.notes].filter(Boolean).join('\n\n');
      bodies[targetId] = { ...target, notes, lastTouched: at };
      // Re-point the candidate's edges; drop self-loops and parallels the
      // re-pointing creates (candidate and target sharing a neighbor).
      const edges: Record<string, Edge> = {};
      const mergedPairs = new Set<string>();
      for (const [eid, e] of Object.entries(s.edges)) {
        const source = e.source === candidateId ? targetId : e.source;
        const targetEnd = e.target === candidateId ? targetId : e.target;
        if (source === targetEnd) continue;
        if (source === targetId || targetEnd === targetId) {
          const key = [e.level, e.type, ...[source, targetEnd].sort()].join('::');
          if (mergedPairs.has(key)) continue;
          mergedPairs.add(key);
        }
        edges[eid] = source !== e.source || targetEnd !== e.target ? { ...e, source, target: targetEnd } : e;
      }
      return { bodies, edges };
    }),
  importRecords: ({ galaxies, bodies, edges }) =>
    set((s) => ({
      galaxies: { ...s.galaxies, ...byId(galaxies) },
      bodies: { ...s.bodies, ...byId(bodies) },
      edges: { ...s.edges, ...byId(edges) },
    })),
  replaceUniverse: ({ galaxies, bodies, edges }) =>
    set({ galaxies: byId(galaxies), bodies: byId(bodies), edges: byId(edges) }),
}));

export const bodiesOf = (bodies: Record<string, Body>, galaxyId: string): Body[] =>
  Object.values(bodies).filter((b) => b.galaxyId === galaxyId && b.status === 'confirmed');

export const candidatesOf = (bodies: Record<string, Body>, galaxyId: string): Body[] =>
  Object.values(bodies).filter((b) => b.galaxyId === galaxyId && b.status === 'candidate');
