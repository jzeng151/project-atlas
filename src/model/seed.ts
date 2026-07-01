import { LOCAL_OWNER, type Body, type Edge, type Galaxy } from './types';

/**
 * Phase 1 seed: three galaxies, a few bodies each, with deliberately varied
 * mastery/source so light has something honest to say from day one.
 * Galaxy-level edges are seeded for Phase 3 (constellations) but not rendered yet.
 */

export const SEED_GALAXIES: Galaxy[] = [
  {
    id: 'gal-ml',
    ownerId: LOCAL_OWNER,
    title: 'Machine Learning',
    description: 'Models, training, and the math underneath.',
    color: '#7fb4ff',
    position: [-22, 4, -6],
    mastery: 0.5,
    edges: ['edge-ml-music'],
  },
  {
    id: 'gal-music',
    ownerId: LOCAL_OWNER,
    title: 'Music Theory',
    description: 'Harmony, rhythm, and why things sound right.',
    color: '#c79bff',
    position: [18, -2, -14],
    mastery: 0.4,
    edges: ['edge-ml-music', 'edge-music-cooking'],
  },
  {
    id: 'gal-cooking',
    ownerId: LOCAL_OWNER,
    title: 'Cooking',
    description: 'Technique and the chemistry of food.',
    color: '#ffb36b',
    position: [6, 10, 16],
    mastery: 0.45,
    edges: ['edge-music-cooking'],
  },
];

const body = (
  partial: Omit<Body, 'ownerId' | 'notes' | 'edges' | 'status' | 'evidenceCount' | 'lastTouched' | 'lastAssessed'> &
    Partial<Pick<Body, 'notes' | 'edges' | 'evidenceCount' | 'lastTouched' | 'lastAssessed'>>,
): Body => ({
  ownerId: LOCAL_OWNER,
  notes: '',
  edges: [],
  status: 'confirmed',
  evidenceCount: 0,
  lastTouched: null,
  lastAssessed: null,
  ...partial,
});

export const SEED_BODIES: Body[] = [
  // Machine Learning — one earned bright star, a dark gap where RL should burn.
  body({
    id: 'ml-backprop',
    galaxyId: 'gal-ml',
    title: 'Backpropagation',
    description: 'Reverse-mode autodiff through the network.',
    size: 0.9,
    mastery: 0.9,
    masterySource: 'assessment-derived',
    evidenceCount: 6,
    lastAssessed: '2026-05-28T19:00:00Z',
    lastTouched: '2026-05-28T19:00:00Z',
    edges: ['edge-backprop-chain'],
  }),
  body({
    id: 'ml-chain-rule',
    galaxyId: 'gal-ml',
    title: 'Chain Rule',
    description: 'The calculus that makes backprop work.',
    size: 0.45,
    mastery: 0.7,
    masterySource: 'self-rated',
    orbits: 'ml-backprop',
    edges: ['edge-backprop-chain'],
  }),
  body({
    id: 'ml-transformers',
    galaxyId: 'gal-ml',
    title: 'Transformers',
    description: 'Attention-based sequence architecture.',
    size: 0.85,
    mastery: 0.55,
    masterySource: 'self-rated',
    edges: ['edge-transformer-attention'],
  }),
  body({
    id: 'ml-attention',
    galaxyId: 'gal-ml',
    title: 'Attention',
    description: 'Q/K/V similarity-weighted mixing.',
    size: 0.5,
    mastery: 0.6,
    masterySource: 'self-rated',
    orbits: 'ml-transformers',
    edges: ['edge-transformer-attention'],
  }),
  body({
    id: 'ml-bayes',
    galaxyId: 'gal-ml',
    title: 'Bayesian Inference',
    description: 'Priors, posteriors, and updating beliefs.',
    size: 0.7,
    mastery: 0.2,
    masterySource: 'self-rated',
  }),
  body({
    id: 'ml-rl',
    galaxyId: 'gal-ml',
    title: 'Reinforcement Learning',
    description: 'Aware it exists. Never studied it.',
    size: 0.65,
    mastery: 0.05,
    masterySource: 'self-rated',
  }),

  // Music Theory — one earned star, mostly provisional half-light.
  body({
    id: 'mu-intervals',
    galaxyId: 'gal-music',
    title: 'Intervals',
    description: 'Distances between pitches and their character.',
    size: 0.8,
    mastery: 0.7,
    masterySource: 'assessment-derived',
    evidenceCount: 3,
    lastAssessed: '2026-04-12T10:00:00Z',
    lastTouched: '2026-04-12T10:00:00Z',
  }),
  body({
    id: 'mu-scales',
    galaxyId: 'gal-music',
    title: 'Scales & Modes',
    description: 'Major, minor, and the seven modes.',
    size: 0.75,
    mastery: 0.5,
    masterySource: 'self-rated',
    edges: ['edge-scales-fifths'],
  }),
  body({
    id: 'mu-fifths',
    galaxyId: 'gal-music',
    title: 'Circle of Fifths',
    description: 'Key relationships around the circle.',
    size: 0.5,
    mastery: 0.45,
    masterySource: 'self-rated',
    orbits: 'mu-scales',
    edges: ['edge-scales-fifths'],
  }),
  body({
    id: 'mu-voice',
    galaxyId: 'gal-music',
    title: 'Voice Leading',
    description: 'Smooth movement between chords.',
    size: 0.6,
    mastery: 0.1,
    masterySource: 'self-rated',
  }),
  body({
    id: 'mu-polyrhythm',
    galaxyId: 'gal-music',
    title: 'Polyrhythm',
    description: 'Competing pulses at once.',
    size: 0.45,
    mastery: 0.3,
    masterySource: 'self-rated',
  }),

  // Cooking — the brightest single star in the universe, and a true void.
  body({
    id: 'ck-maillard',
    galaxyId: 'gal-cooking',
    title: 'Maillard Reaction',
    description: 'Browning chemistry: heat, amino acids, sugars.',
    size: 0.7,
    mastery: 0.95,
    masterySource: 'assessment-derived',
    evidenceCount: 8,
    lastAssessed: '2026-06-01T18:30:00Z',
    lastTouched: '2026-06-01T18:30:00Z',
  }),
  body({
    id: 'ck-knife',
    galaxyId: 'gal-cooking',
    title: 'Knife Skills',
    description: 'Cuts, grip, and keeping edges sharp.',
    size: 0.6,
    mastery: 0.75,
    masterySource: 'self-rated',
  }),
  body({
    id: 'ck-emulsion',
    galaxyId: 'gal-cooking',
    title: 'Emulsions',
    description: 'Fat and water, persuaded to coexist.',
    size: 0.5,
    mastery: 0.4,
    masterySource: 'self-rated',
    orbits: 'ck-maillard',
  }),
  body({
    id: 'ck-stocks',
    galaxyId: 'gal-cooking',
    title: 'Stocks & Reductions',
    description: 'Extracting and concentrating flavor.',
    size: 0.55,
    mastery: 0.15,
    masterySource: 'self-rated',
  }),
  body({
    id: 'ck-ferment',
    galaxyId: 'gal-cooking',
    title: 'Fermentation',
    description: 'A void. Nothing known yet.',
    size: 0.65,
    mastery: 0,
    masterySource: 'self-rated',
  }),
];

export const SEED_EDGES: Edge[] = [
  // Universe level: domain relations.
  { id: 'edge-ml-music', source: 'gal-ml', target: 'gal-music', type: 'related', weight: 0.4, level: 'universe' },
  { id: 'edge-music-cooking', source: 'gal-music', target: 'gal-cooking', type: 'related', weight: 0.2, level: 'universe' },
  // Galaxy level: constellation edges (rendered in Phase 3).
  { id: 'edge-backprop-chain', source: 'ml-backprop', target: 'ml-chain-rule', type: 'depends-on', weight: 0.8, level: 'galaxy' },
  { id: 'edge-transformer-attention', source: 'ml-transformers', target: 'ml-attention', type: 'contains', weight: 0.9, level: 'galaxy' },
  { id: 'edge-scales-fifths', source: 'mu-scales', target: 'mu-fifths', type: 'related', weight: 0.7, level: 'galaxy' },
];
