import type { Body, MasteryLevel } from './types';
import { decayFactor } from './decay';

/** The color/temperature scale, brightest first. Config object per the brief. */
export const MASTERY_LEVELS: MasteryLevel[] = [
  { id: 'mastered', label: 'Mastered', color: '#bfd9ff', lightIntensity: 1.0, order: 0, min: 0.85 },
  { id: 'working', label: 'Working', color: '#ffe2b0', lightIntensity: 0.6, order: 1, min: 0.6 },
  { id: 'shaky', label: 'Shaky', color: '#ff9c5b', lightIntensity: 0.3, order: 2, min: 0.35 },
  { id: 'aware', label: 'Aware, unstudied', color: '#8a4a32', lightIntensity: 0.12, order: 3, min: 0.05 },
  { id: 'unknown', label: 'Unknown', color: '#232a3a', lightIntensity: 0.03, order: 4, min: 0 },
];

/** Self-rated mastery is provisional: it never glows as bright as earned mastery. */
const PROVISIONAL_LIGHT_FACTOR = 0.55;

type LightSource = Pick<Body, 'mastery' | 'masterySource' | 'lastAssessed'>;

/**
 * Effective mastery is ALWAYS derived at read time, never stored as brightness.
 * Earned mastery cools with time since assessment — the dimming is the re-test
 * invite. Self-rated mastery doesn't decay; it was never lit by evidence.
 */
export function effectiveMastery(body: LightSource, now: number): number {
  if (body.masterySource === 'self-rated') return body.mastery;
  return body.mastery * decayFactor(body.lastAssessed, now);
}

export function masteryLevelFor(mastery: number): MasteryLevel {
  return MASTERY_LEVELS.find((l) => mastery >= l.min) ?? MASTERY_LEVELS[MASTERY_LEVELS.length - 1];
}

/** The only path visuals may use to decide how a body glows. */
export function lightFor(body: LightSource, now: number): { intensity: number; color: string } {
  const level = masteryLevelFor(effectiveMastery(body, now));
  const provisional = body.masterySource === 'self-rated' ? PROVISIONAL_LIGHT_FACTOR : 1;
  return { intensity: level.lightIntensity * provisional, color: level.color };
}

/** Galaxy brightness = mean of its bodies' effective light, so the universe view reads honestly. */
export function aggregateLight(bodies: LightSource[], now: number): number {
  if (bodies.length === 0) return 0.03;
  const sum = bodies.reduce((acc, b) => acc + lightFor(b, now).intensity, 0);
  return sum / bodies.length;
}

/** Mean effective mastery — for classifying a whole galaxy on the temperature scale. */
export function aggregateMastery(bodies: LightSource[], now: number): number {
  if (bodies.length === 0) return 0;
  return bodies.reduce((acc, b) => acc + effectiveMastery(b, now), 0) / bodies.length;
}
