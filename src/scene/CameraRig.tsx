import { CameraControls } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Sphere, Vector3 } from 'three';
import type CameraControlsImpl from 'camera-controls';
import { useGraph } from '../state/store';
import { useNav } from '../state/nav';
import { controlsRef } from './controls';

export const UNIVERSE_CLAMPS = { min: 18, max: 200 };
export const GALAXY_CLAMPS = { min: 5, max: 28 };

/**
 * Drag-orbit + scroll/pinch zoom within a level. camera-controls handles
 * mouse and touch (one-finger rotate, two-finger pinch-dolly) natively,
 * which is what keeps the input layer mobile-capable from day one.
 */
export function CameraRig() {
  const ref = useRef<CameraControlsImpl | null>(null);
  const size = useThree((s) => s.size);
  const mounted = useRef(false);

  useEffect(() => {
    controlsRef.current = ref.current;
    if (ref.current) {
      ref.current.minDistance = UNIVERSE_CLAMPS.min;
      ref.current.maxDistance = UNIVERSE_CLAMPS.max;
    }
    return () => {
      controlsRef.current = null;
    };
  }, []);

  // Frame the whole galaxy field for the actual viewport aspect — the default
  // pose assumes landscape and crops galaxies on portrait phones. Re-runs on
  // resize/rotation, but only at universe rest so it never fights the
  // TransitionDirector's imperative flight.
  useEffect(() => {
    const controls = ref.current;
    if (!controls) return;
    if (useNav.getState().nav.kind !== 'universe') return;
    const positions = Object.values(useGraph.getState().galaxies).map((g) => new Vector3(...g.position));
    if (positions.length === 0) return;
    const center = positions.reduce((acc, p) => acc.add(p), new Vector3()).divideScalar(positions.length);
    const radius = Math.max(...positions.map((p) => p.distanceTo(center))) + 8; // halo + label margin
    void controls.fitToSphere(new Sphere(center, radius), mounted.current);
    mounted.current = true;
  }, [size.width, size.height]);

  return <CameraControls ref={ref} makeDefault smoothTime={0.18} draggingSmoothTime={0.07} />;
}
