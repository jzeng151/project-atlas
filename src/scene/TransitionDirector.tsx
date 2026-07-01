import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useControls } from 'leva';
import { isTransitioning, useNav } from '../state/nav';
import { useGraph } from '../state/store';
import { Spring, SPRINGS } from '../motion/springs';
import { bodyProgress, diveProgress } from '../motion/progress';
import { clearFocus } from '../motion/magnify';
import { controlsRef } from './controls';
import { bodyAnchors } from './anchors';
import { GALAXY_CLAMPS, UNIVERSE_CLAMPS } from './CameraRig';

const BODY_CLAMPS = { min: 1.5, max: 12 };

const tmpPos = new Vector3();
const tmpTgt = new Vector3();

/**
 * Owns both cinematic flights: universe ⇄ galaxy and galaxy ⇄ body. On a dive
 * it freezes user control immediately, awaits the level's data (the Phase 5
 * persistence seam), then arms a spring-eased camera path and publishes
 * diveProgress.t / bodyProgress.t so the levels fade and bloom against the
 * same clock. One flight spring serves all transitions — only one runs at a
 * time, by the nav machine's guards. `armed` closes two races: R3F's frame
 * loop ticking before this effect, and a slow (future IndexedDB) load
 * resolving after the user navigated away.
 */
export function TransitionDirector() {
  const nav = useNav((s) => s.nav);

  useControls('motion · dive', {
    stiffness: {
      value: SPRINGS.dive.stiffness,
      min: 2,
      max: 60,
      step: 0.5,
      onChange: (v: number) => {
        SPRINGS.dive.stiffness = v;
      },
    },
    damping: {
      value: SPRINGS.dive.damping,
      min: 1,
      max: 30,
      step: 0.1,
      onChange: (v: number) => {
        SPRINGS.dive.damping = v;
      },
    },
  });
  const { approachDistance, approachLift, bodyApproach } = useControls('motion · framing', {
    approachDistance: { value: 18, min: 6, max: 30, step: 0.5 },
    approachLift: { value: 6, min: 0, max: 12, step: 0.1 },
    bodyApproach: { value: 5.5, min: 1.5, max: 12, step: 0.1 },
  });
  const framingRef = useRef({ approachDistance, approachLift, bodyApproach });
  framingRef.current = { approachDistance, approachLift, bodyApproach };

  const armed = useRef(false);
  const flight = useRef(new Spring(0, SPRINGS.dive));
  const fromPos = useRef(new Vector3());
  const fromTgt = useRef(new Vector3());
  const toPos = useRef(new Vector3());
  const toTgt = useRef(new Vector3());
  // Spatial memory: fly-out restores where you were orbiting before each dive.
  const universePos = useRef(new Vector3());
  const universeTgt = useRef(new Vector3());
  const galaxyPos = useRef(new Vector3());
  const galaxyTgt = useRef(new Vector3());

  // useLayoutEffect: runs synchronously at commit, before R3F's next frame,
  // so input is frozen and `armed` is coherent before useFrame can observe
  // the new nav state.
  useLayoutEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (!isTransitioning(nav)) return;

    // Stale magnify focus must not survive a level change.
    clearFocus('universe');
    clearFocus('galaxy');
    controls.enabled = false; // freeze input at intent, before any async work

    const arm = (from: { pos: Vector3; tgt: Vector3 }, to: { pos: Vector3; tgt: Vector3 }) => {
      fromPos.current.copy(from.pos);
      fromTgt.current.copy(from.tgt);
      toPos.current.copy(to.pos);
      toTgt.current.copy(to.tgt);
      flight.current.jump(0);
      flight.current.target = 1;
      armed.current = true;
    };

    // `false` = the live rendered pose; the default returns the smoothing
    // goal, which teleports the camera when a dive starts mid-inertia.
    const livePos = controls.getPosition(new Vector3(), false);
    const liveTgt = controls.getTarget(new Vector3(), false);

    if (nav.kind === 'diving') {
      let cancelled = false;
      useGraph
        .getState()
        .ensureGalaxyLoaded(nav.galaxyId)
        .catch(() => undefined) // hydration failure must not strand us mid-dive
        .then(() => {
          if (cancelled) return;
          const galaxy = useGraph.getState().galaxies[nav.galaxyId];
          if (!galaxy) {
            controls.enabled = true;
            useNav.getState().cancelFlight();
            return;
          }
          universePos.current.copy(livePos);
          universeTgt.current.copy(liveTgt);
          const center = new Vector3(...galaxy.position);
          // Approach along the current view ray so the dive reads as "rush in",
          // with a lift so the galaxy plane is legible on arrival.
          const dir = livePos.clone().sub(center);
          if (dir.lengthSq() < 1e-6) dir.set(0, 0.3, 1);
          dir.normalize();
          const pos = center
            .clone()
            .addScaledVector(dir, framingRef.current.approachDistance)
            .add(new Vector3(0, framingRef.current.approachLift, 0));
          arm({ pos: livePos, tgt: liveTgt }, { pos, tgt: center });
        });
      return () => {
        cancelled = true;
      };
    }

    if (nav.kind === 'flyingOut') {
      arm({ pos: livePos, tgt: liveTgt }, { pos: universePos.current.clone(), tgt: universeTgt.current.clone() });
      return;
    }

    if (nav.kind === 'divingToBody') {
      const anchor = bodyAnchors.get(nav.bodyId);
      if (!anchor) {
        // Body isn't rendered (rare same-frame unmount) — cancel back to the
        // galaxy with coherent clamps rather than "arriving" at nothing.
        controls.minDistance = GALAXY_CLAMPS.min;
        controls.maxDistance = GALAXY_CLAMPS.max;
        bodyProgress.t = 0;
        controls.enabled = true;
        useNav.getState().cancelFlight();
        return;
      }
      galaxyPos.current.copy(livePos);
      galaxyTgt.current.copy(liveTgt);
      const center = anchor.getWorldPosition(new Vector3());
      const dir = livePos.clone().sub(center);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0.2, 1);
      dir.normalize();
      const pos = center.clone().addScaledVector(dir, framingRef.current.bodyApproach);
      pos.y += framingRef.current.bodyApproach * 0.18;
      arm({ pos: livePos, tgt: liveTgt }, { pos, tgt: center });
      return;
    }

    if (nav.kind === 'flyingOutToGalaxy') {
      arm({ pos: livePos, tgt: liveTgt }, { pos: galaxyPos.current.clone(), tgt: galaxyTgt.current.clone() });
    }
  }, [nav]);

  useFrame((_, dt) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (!isTransitioning(nav)) {
      diveProgress.t = nav.kind === 'universe' ? 0 : 1;
      bodyProgress.t = nav.kind === 'body' ? 1 : 0;
      return;
    }
    if (!armed.current) return; // level data not ready yet — hold position

    const s = flight.current.step(dt);
    if (nav.kind === 'diving') diveProgress.t = s;
    else if (nav.kind === 'flyingOut') diveProgress.t = 1 - s;
    else if (nav.kind === 'divingToBody') bodyProgress.t = s;
    else if (nav.kind === 'flyingOutToGalaxy') bodyProgress.t = 1 - s;

    tmpPos.lerpVectors(fromPos.current, toPos.current, s);
    tmpTgt.lerpVectors(fromTgt.current, toTgt.current, s);
    controls.setLookAt(tmpPos.x, tmpPos.y, tmpPos.z, tmpTgt.x, tmpTgt.y, tmpTgt.z, false);

    if (flight.current.settled) {
      armed.current = false;
      controls.setLookAt(
        toPos.current.x,
        toPos.current.y,
        toPos.current.z,
        toTgt.current.x,
        toTgt.current.y,
        toTgt.current.z,
        false,
      );
      if (nav.kind === 'diving') {
        diveProgress.t = 1;
        controls.minDistance = GALAXY_CLAMPS.min;
        controls.maxDistance = GALAXY_CLAMPS.max;
      } else if (nav.kind === 'flyingOut') {
        diveProgress.t = 0;
        controls.minDistance = UNIVERSE_CLAMPS.min;
        controls.maxDistance = UNIVERSE_CLAMPS.max;
      } else if (nav.kind === 'divingToBody') {
        bodyProgress.t = 1;
        controls.minDistance = BODY_CLAMPS.min;
        controls.maxDistance = BODY_CLAMPS.max;
      } else {
        bodyProgress.t = 0;
        controls.minDistance = GALAXY_CLAMPS.min;
        controls.maxDistance = GALAXY_CLAMPS.max;
      }
      controls.enabled = true;
      useNav.getState().arrive();
    }
  }, -1);

  return null;
}
