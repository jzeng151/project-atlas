import { describe, expect, it } from 'vitest';
import { DECAY, decayFactor, isDecayed } from './decay';

const NOW = Date.parse('2026-06-12T00:00:00Z');
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe('decayFactor', () => {
  it('holds full strength through the grace period', () => {
    expect(decayFactor(daysAgo(0), NOW)).toBe(1);
    expect(decayFactor(daysAgo(DECAY.graceDays), NOW)).toBe(1);
  });

  it('halves the decayable portion after one half-life past grace', () => {
    const f = decayFactor(daysAgo(DECAY.graceDays + DECAY.halfLifeDays), NOW);
    expect(f).toBeCloseTo(DECAY.floor + (1 - DECAY.floor) / 2, 5);
  });

  it('never decays below the floor', () => {
    expect(decayFactor(daysAgo(10000), NOW)).toBeGreaterThanOrEqual(DECAY.floor);
    expect(decayFactor(daysAgo(10000), NOW)).toBeCloseTo(DECAY.floor, 2);
  });

  it('treats never-assessed and unparseable dates as undecayed', () => {
    expect(decayFactor(null, NOW)).toBe(1);
    expect(decayFactor('not-a-date', NOW)).toBe(1);
  });

  it('flags visible decay for the cooling invite', () => {
    expect(isDecayed(daysAgo(1), NOW)).toBe(false);
    expect(isDecayed(daysAgo(DECAY.graceDays + DECAY.halfLifeDays), NOW)).toBe(true);
  });
});
