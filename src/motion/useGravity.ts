import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Spring } from './springs';
import { MAGNIFY, falloff, magnifyFocus } from './magnify';

/**
 * The tactile half of the shared motion DNA: drives one node's swell scale and
 * field displacement from the level's magnify focus. Apply the returned ref to
 * a group that owns no other transform.
 *
 * `fieldPos` is the node's stable position in the level's field space; pass
 * null for nodes without one (orbiting moons) — they swell but neither part
 * the field nor get parted.
 */
export function useGravity(
  level: 'universe' | 'galaxy',
  id: string,
  fieldPos: [number, number, number] | null,
): React.RefObject<Group | null> {
  const ref = useRef<Group>(null);
  const springs = useRef({
    swell: new Spring(1, MAGNIFY.spring),
    ox: new Spring(0, MAGNIFY.spring),
    oy: new Spring(0, MAGNIFY.spring),
    oz: new Spring(0, MAGNIFY.spring),
  }).current;

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const focus = magnifyFocus[level];

    springs.swell.target = focus.id === id ? MAGNIFY.swell : 1;

    let px = 0;
    let py = 0;
    let pz = 0;
    if (fieldPos && focus.id && focus.id !== id && focus.pos) {
      const dx = fieldPos[0] - focus.pos.x;
      const dy = fieldPos[1] - focus.pos.y;
      const dz = fieldPos[2] - focus.pos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 1e-4) {
        const k = falloff(d);
        if (k > 0) {
          const push = (MAGNIFY.radius * MAGNIFY.push * k) / d;
          px = dx * push;
          py = dy * push;
          pz = dz * push;
        }
      }
    }
    springs.ox.target = px;
    springs.oy.target = py;
    springs.oz.target = pz;

    g.scale.setScalar(springs.swell.step(dt));
    g.position.set(springs.ox.step(dt), springs.oy.step(dt), springs.oz.step(dt));
  });

  return ref;
}
