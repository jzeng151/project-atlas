import { Vector3 } from 'three';
import type { SpringConfig } from './springs';

/**
 * Gravitational hover-magnify parameters. Mutated live by leva (shared by
 * reference, like SPRINGS). The focused body swells; neighbors within `radius`
 * are gently parted along the line away from it, settling back on exit.
 */
export const MAGNIFY = {
  /** World units within which neighbors part. */
  radius: 4.5,
  /** Scale multiplier for the focused body. */
  swell: 1.55,
  /** Peak neighbor displacement, as a fraction of radius. */
  push: 0.3,
  spring: { stiffness: 60, damping: 16 } satisfies SpringConfig,
};

interface Focus {
  id: string | null;
  /** Position in the level's field space; null when the focused body has no
   *  stable field position (orbiting moons swell but don't part the field). */
  pos: Vector3 | null;
}

/** Currently magnified node per level. Mutable at pointer rate, read in useFrame. */
export const magnifyFocus: { universe: Focus; galaxy: Focus } = {
  universe: { id: null, pos: null },
  galaxy: { id: null, pos: null },
};

const scratch = { universe: new Vector3(), galaxy: new Vector3() };

export function setFocus(level: 'universe' | 'galaxy', id: string, pos: [number, number, number] | null): void {
  magnifyFocus[level].id = id;
  magnifyFocus[level].pos = pos ? scratch[level].set(...pos) : null;
}

export function clearFocus(level: 'universe' | 'galaxy', onlyIfId?: string): void {
  if (onlyIfId && magnifyFocus[level].id !== onlyIfId) return;
  magnifyFocus[level].id = null;
  magnifyFocus[level].pos = null;
}

/** Quartic falloff kernel: 1 at the focus, 0 at the radius edge. */
export function falloff(distance: number): number {
  const n = distance / MAGNIFY.radius;
  if (n >= 1) return 0;
  const k = 1 - n * n;
  return k * k;
}

/**
 * Touch has no hover: first tap magnifies, second tap activates. A mutable env
 * (not a const) so scripted verification and the dev console can exercise the
 * touch path; real devices resolve it from the primary pointer at load.
 */
export const pointerEnv = {
  coarse: typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
};

// Hybrids (2-in-1s, touchscreen laptops) can change primary pointer at runtime.
if (typeof window !== 'undefined') {
  window.matchMedia('(pointer: coarse)').addEventListener('change', (e) => {
    pointerEnv.coarse = e.matches;
  });
}
