import { describe, expect, it } from 'vitest';
import { aggregateLight, lightFor, masteryLevelFor } from './mastery';

const NOW = Date.parse('2026-06-12T00:00:00Z');

describe('masteryLevelFor boundaries', () => {
  it('maps mastery ranges onto the temperature scale', () => {
    expect(masteryLevelFor(0).id).toBe('unknown');
    expect(masteryLevelFor(0.04).id).toBe('unknown');
    expect(masteryLevelFor(0.05).id).toBe('aware');
    expect(masteryLevelFor(0.35).id).toBe('shaky');
    expect(masteryLevelFor(0.6).id).toBe('working');
    expect(masteryLevelFor(0.85).id).toBe('mastered');
    expect(masteryLevelFor(1).id).toBe('mastered');
  });
});

describe('effectiveMastery decay', () => {
  it('cools earned mastery with age, but never self-rated', async () => {
    const { effectiveMastery } = await import('./mastery');
    const old = new Date(NOW - 141 * 86_400_000).toISOString(); // grace + one half-life
    const earned = { mastery: 0.9, masterySource: 'assessment-derived' as const, lastAssessed: old };
    const claimed = { mastery: 0.9, masterySource: 'self-rated' as const, lastAssessed: old };
    expect(effectiveMastery(earned, NOW)).toBeCloseTo(0.9 * (0.35 + 0.65 / 2), 5);
    expect(effectiveMastery(claimed, NOW)).toBe(0.9);
  });
});

describe('lightFor', () => {
  it('dims self-rated mastery — provisional light never matches earned light', () => {
    const earned = lightFor({ mastery: 0.9, masterySource: 'assessment-derived', lastAssessed: null }, NOW);
    const claimed = lightFor({ mastery: 0.9, masterySource: 'self-rated', lastAssessed: null }, NOW);
    expect(claimed.color).toBe(earned.color);
    expect(claimed.intensity).toBeLessThan(earned.intensity);
  });
});

describe('aggregateLight', () => {
  it('treats an empty galaxy as near-dark, not an error', () => {
    expect(aggregateLight([], NOW)).toBeCloseTo(0.03);
  });

  it('averages body light so one bright star cannot claim the whole domain', () => {
    const bright = { mastery: 0.95, masterySource: 'assessment-derived' as const, lastAssessed: null };
    const dark = { mastery: 0, masterySource: 'self-rated' as const, lastAssessed: null };
    const mixed = aggregateLight([bright, dark], NOW);
    expect(mixed).toBeLessThan(lightFor(bright, NOW).intensity);
    expect(mixed).toBeGreaterThan(lightFor(dark, NOW).intensity);
  });
});
