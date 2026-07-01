import { LOCAL_OWNER, type Body, type Edge, type Galaxy } from '../model/types';
import type { ParsedNote } from './markdown';

/**
 * Turn parsed notes into an import plan: candidate bodies arriving as dim,
 * unconfirmed matter at their hinted galaxy's edge, plus the edges their
 * links imply. Nothing here touches the universe — the staging area decides.
 */
export interface ImportPlan {
  newGalaxies: Galaxy[];
  candidates: Body[];
  edges: Edge[];
  /** Notes skipped because a body with the same title already exists. */
  skipped: string[];
}

const PALETTE = ['#7fd0c9', '#e8a0c5', '#a8d08a', '#d9c178', '#90a8e8', '#e89a78'];
const GOLDEN_ANGLE = 2.399963229728653;

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function planImport(
  notes: ParsedNote[],
  existing: { galaxies: Record<string, Galaxy>; bodies: Record<string, Body> },
  now: string,
): ImportPlan {
  const plan: ImportPlan = { newGalaxies: [], candidates: [], edges: [], skipped: [] };

  const galaxyByTitle = new Map(Object.values(existing.galaxies).map((g) => [g.title.toLowerCase(), g]));
  const bodyByTitle = new Map(Object.values(existing.bodies).map((b) => [b.title.toLowerCase(), b]));
  const usedIds = new Set([...Object.keys(existing.bodies), ...Object.keys(existing.galaxies)]);
  let galaxyIndex = Object.keys(existing.galaxies).length;

  const uniqueId = (prefix: string, title: string): string => {
    const base = `${prefix}-${slug(title) || 'untitled'}`;
    let id = base;
    let n = 2;
    while (usedIds.has(id)) id = `${base}-${n++}`;
    usedIds.add(id);
    return id;
  };

  const galaxyFor = (hint: string | null): Galaxy => {
    const title = hint?.trim() || 'Inbox';
    const found = galaxyByTitle.get(title.toLowerCase());
    if (found) return found;
    // New galaxies join the universe on an outer ring, deterministically placed.
    const angle = galaxyIndex * GOLDEN_ANGLE + hash01(title) * 0.7;
    const galaxy: Galaxy = {
      id: uniqueId('gal', title),
      ownerId: LOCAL_OWNER,
      title,
      description: 'Imported domain — confirm and describe it.',
      color: PALETTE[galaxyIndex % PALETTE.length],
      position: [Math.cos(angle) * 34, (hash01(title + ':y') - 0.5) * 10, Math.sin(angle) * 34],
      mastery: 0,
      edges: [],
    };
    galaxyIndex++;
    galaxyByTitle.set(title.toLowerCase(), galaxy);
    plan.newGalaxies.push(galaxy);
    return galaxy;
  };

  // First pass: create candidates (or resolve to existing bodies by title).
  const resolved = new Map<string, { id: string; galaxyId: string }>();
  for (const note of notes) {
    const existingBody = bodyByTitle.get(note.title.toLowerCase());
    if (existingBody) {
      plan.skipped.push(note.title);
      resolved.set(note.title.toLowerCase(), { id: existingBody.id, galaxyId: existingBody.galaxyId });
      continue;
    }
    const galaxy = galaxyFor(note.galaxyHint);
    const body: Body = {
      id: uniqueId('imp', note.title),
      ownerId: LOCAL_OWNER,
      galaxyId: galaxy.id,
      title: note.title,
      description: '',
      size: 0.5,
      mastery: 0,
      masterySource: 'self-rated',
      evidenceCount: 0,
      lastTouched: now,
      lastAssessed: null,
      notes: note.notes,
      edges: [],
      status: 'candidate',
    };
    plan.candidates.push(body);
    resolved.set(note.title.toLowerCase(), { id: body.id, galaxyId: body.galaxyId });
  }

  // Second pass: edges between resolved bodies in the same galaxy. Links may
  // point at imported notes or at bodies already in the universe. (The data
  // model's edge levels are universe|galaxy, so cross-galaxy body links are
  // dropped rather than misfiled.)
  const resolveLink = (title: string): { id: string; galaxyId: string } | undefined => {
    const fromImport = resolved.get(title.toLowerCase());
    if (fromImport) return fromImport;
    const existingBody = bodyByTitle.get(title.toLowerCase());
    return existingBody ? { id: existingBody.id, galaxyId: existingBody.galaxyId } : undefined;
  };
  const seen = new Set<string>();
  for (const note of notes) {
    const from = resolved.get(note.title.toLowerCase());
    if (!from) continue;
    for (const link of note.links) {
      const to = resolveLink(link);
      if (!to || to.id === from.id || to.galaxyId !== from.galaxyId) continue;
      const key = [from.id, to.id].sort().join('::');
      if (seen.has(key)) continue;
      seen.add(key);
      plan.edges.push({
        id: uniqueId('edge', `${from.id}-${to.id}`),
        source: from.id,
        target: to.id,
        type: 'linked',
        weight: 0.6,
        level: 'galaxy',
      });
    }
  }
  return plan;
}
