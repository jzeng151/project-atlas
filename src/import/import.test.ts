import { describe, expect, it } from 'vitest';
import { parseVault } from './markdown';
import { planImport } from './plan';
import { SEED_BODIES, SEED_GALAXIES } from '../model/seed';

const NOW = '2026-06-12T00:00:00Z';

const obsidianVault = [
  {
    path: 'Machine Learning/Gradient Descent.md',
    content: '---\ntags: [ml, optimization]\n---\nSteps toward the minimum. Related: [[Backpropagation]] and [[Learning Rate|lr]].',
  },
  { path: 'Machine Learning/Learning Rate.md', content: 'Step size. See [[Gradient Descent#intuition]]. #ml' },
  { path: 'Stoicism/Dichotomy of Control.md', content: 'Some things are up to us.' },
  { path: 'loose-note.md', content: 'No folder, no tags.' },
  { path: 'image.png', content: 'binary' },
];

describe('parseVault — Obsidian', () => {
  it('maps notes, links, folders, and tags', () => {
    const notes = parseVault(obsidianVault);
    expect(notes).toHaveLength(4); // png excluded
    const gd = notes.find((n) => n.title === 'Gradient Descent')!;
    expect(gd.galaxyHint).toBe('Machine Learning');
    expect(gd.links).toEqual(['Backpropagation', 'Learning Rate']); // alias + heading stripped
    expect(gd.tags).toContain('optimization');
    expect(gd.notes).not.toContain('---'); // frontmatter stripped
    const loose = notes.find((n) => n.title === 'loose-note')!;
    expect(loose.galaxyHint).toBeNull();
  });
});

describe('parseVault — hostile input', () => {
  it('survives a bracket-bomb note without freezing (ReDoS regression)', () => {
    const notes = parseVault([{ path: 'V/A/bomb.md', content: '[['.repeat(250_000) }]);
    expect(notes[0].links).toEqual([]);
  });

  it('still parses links after a nested opener', () => {
    const notes = parseVault([{ path: 'a.md', content: 'x [[ broken [[Real Link]] y' }]);
    expect(notes[0].links).toEqual(['Real Link']);
  });
});

describe('parseVault — directory-picker root', () => {
  it('strips the shared root folder so subfolders become the hints', () => {
    const notes = parseVault([
      { path: 'MyVault/Machine Learning/A.md', content: 'a' },
      { path: 'MyVault/Stoicism/B.md', content: 'b' },
      { path: 'MyVault/loose.md', content: 'c' },
    ]);
    expect(notes.find((n) => n.title === 'A')?.galaxyHint).toBe('Machine Learning');
    expect(notes.find((n) => n.title === 'loose')?.galaxyHint).toBeNull();
  });

  it('does not strip when files do not share a root', () => {
    const notes = parseVault([
      { path: 'Machine Learning/A.md', content: 'a' },
      { path: 'loose.md', content: 'c' },
    ]);
    expect(notes.find((n) => n.title === 'A')?.galaxyHint).toBe('Machine Learning');
  });
});

describe('parseVault — Notion mode', () => {
  it('strips id suffixes and resolves encoded md links', () => {
    const notes = parseVault(
      [
        {
          path: 'Export abc/Music 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md',
          content: 'See [Circle of Fifths](Music%20Theory/Circle%20of%20Fifths%201234567890abcdef1234567890abcdef.md) and [site](https://example.com).',
        },
      ],
      { notion: true },
    );
    expect(notes[0].title).toBe('Music');
    expect(notes[0].links).toEqual(['Circle of Fifths']);
  });
});

describe('planImport', () => {
  const existing = {
    galaxies: Object.fromEntries(SEED_GALAXIES.map((g) => [g.id, g])),
    bodies: Object.fromEntries(SEED_BODIES.map((b) => [b.id, b])),
  };

  it('routes hinted notes into matching galaxies and creates new ones on a ring', () => {
    const plan = planImport(parseVault(obsidianVault), existing, NOW);
    const gd = plan.candidates.find((c) => c.title === 'Gradient Descent')!;
    expect(gd.galaxyId).toBe('gal-ml'); // matched "Machine Learning" by title
    expect(gd.status).toBe('candidate');
    expect(gd.mastery).toBe(0);
    const newTitles = plan.newGalaxies.map((g) => g.title).sort();
    expect(newTitles).toEqual(['Inbox', 'Stoicism']);
  });

  it('skips title collisions with existing bodies and resolves their edges', () => {
    const vault = [
      { path: 'V/Machine Learning/Backpropagation.md', content: 'dup of existing' },
      { path: 'V/Machine Learning/Gradient Descent.md', content: 'links [[Backpropagation]]' },
    ];
    const plan = planImport(parseVault(vault), existing, NOW);
    expect(plan.skipped).toEqual(['Backpropagation']);
    expect(plan.candidates).toHaveLength(1);
    expect(plan.edges).toHaveLength(1);
    expect(plan.edges[0].target).toBe('ml-backprop'); // resolved to the existing body
    expect(plan.edges[0].level).toBe('galaxy');
  });

  it('resolves links to existing bodies that are not part of the import', () => {
    const vault = [{ path: 'V/Machine Learning/Gradient Descent.md', content: '[[Backpropagation]]' }];
    const plan = planImport(parseVault(vault), existing, NOW);
    expect(plan.edges).toHaveLength(1);
    expect(plan.edges[0].target).toBe('ml-backprop');
  });

  it('drops cross-galaxy links rather than misfiling them', () => {
    const vault = [
      { path: 'Machine Learning/A.md', content: '[[B]]' },
      { path: 'Stoicism/B.md', content: '' },
    ];
    const plan = planImport(parseVault(vault), existing, NOW);
    expect(plan.edges).toHaveLength(0);
  });
});
