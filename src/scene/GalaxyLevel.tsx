import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text, useCursor } from '@react-three/drei';
import { AdditiveBlending, Color, type Group, type MeshBasicMaterial, type SpriteMaterial } from 'three';
import { bodiesOf, candidatesOf, useGraph } from '../state/store';
import { encounterBodyId, useNav } from '../state/nav';
import { useFlags } from '../state/flags';
import { lightFor } from '../model/mastery';
import { bodyProgress, diveProgress } from '../motion/progress';
import { encounterPulse } from '../motion/pulse';
import { smoothstep } from '../motion/springs';
import { clearFocus, magnifyFocus, pointerEnv, setFocus } from '../motion/magnify';
import { useGravity } from '../motion/useGravity';
import { bodyAnchors } from './anchors';
import { ConstellationEdges } from './ConstellationEdges';
import { getHaloTexture } from './halo';
import { LABEL_FONT_URL } from '../ui/font';
import type { Body } from '../model/types';

const GOLDEN_ANGLE = 2.399963229728653;

/** Deterministic pseudo-random in [0,1) so layouts are stable across reloads. */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

interface PlacedStar {
  body: Body;
  position: [number, number, number];
  radius: number;
}

interface PlacedMoon {
  body: Body;
  parent: [number, number, number];
  orbitRadius: number;
  speed: number;
  phase: number;
  tilt: number;
  radius: number;
}

/**
 * Bodies carry no stored position (per the data model) — placement is computed.
 * Stars spread on a golden-angle disc; orbiting bodies circle their parent.
 */
function layoutGalaxy(bodies: Body[]): { stars: PlacedStar[]; moons: PlacedMoon[] } {
  const stars = bodies.filter((b) => !b.orbits);
  const placed = stars.map((body, i) => {
    const angle = i * GOLDEN_ANGLE + hash01(body.id) * 0.8;
    const r = 2.4 + 5 * Math.sqrt((i + 0.5) / Math.max(1, stars.length));
    const y = (hash01(body.id + ':y') - 0.5) * 2.6;
    return {
      body,
      position: [r * Math.cos(angle), y, r * Math.sin(angle)] as [number, number, number],
      radius: 0.3 + body.size * 0.8,
    };
  });
  const starById = new Map(placed.map((s) => [s.body.id, s]));
  const moons = bodies
    .filter((b) => b.orbits)
    .flatMap((body) => {
      const parent = starById.get(body.orbits!);
      if (!parent) return []; // orphaned orbit ref; body stays unrendered until re-parented
      return [
        {
          body,
          parent: parent.position,
          orbitRadius: parent.radius + 0.9 + hash01(body.id + ':r') * 0.8,
          speed: 0.12 + hash01(body.id + ':s') * 0.18,
          phase: hash01(body.id + ':p') * Math.PI * 2,
          tilt: (hash01(body.id + ':t') - 0.5) * 0.7,
          radius: 0.16 + body.size * 0.38,
        },
      ];
    });
  return { stars: placed, moons };
}

/** Level 2: inside a galaxy. Blooms open from a point as the dive lands. */
export function GalaxyLevel({ galaxyId }: { galaxyId: string }) {
  const galaxy = useGraph((s) => s.galaxies[galaxyId]);
  const bodies = useGraph((s) => s.bodies);
  const layout = useMemo(() => layoutGalaxy(bodiesOf(bodies, galaxyId)), [bodies, galaxyId]);

  const groupRef = useRef<Group>(null);
  const nucleusRef = useRef<SpriteMaterial>(null);
  const nucleusColor = useMemo(() => (galaxy ? new Color(galaxy.color).multiplyScalar(0.8) : new Color()), [galaxy]);

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const bloom = smoothstep(0.3, 0.97, diveProgress.t);
    g.visible = bloom > 0.001;
    g.scale.setScalar(0.02 + 0.98 * bloom);
    if (nucleusRef.current) nucleusRef.current.opacity = 0.16 * bloom;
  });

  if (!galaxy) return null;
  return (
    <group ref={groupRef} position={galaxy.position}>
      {/* Faint nucleus carries the galaxy's color identity into level 2. */}
      <sprite scale={[10, 10, 1]} raycast={() => null}>
        <spriteMaterial
          ref={nucleusRef}
          map={getHaloTexture()}
          color={nucleusColor}
          transparent
          opacity={0.16}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      {layout.stars.map((s) => (
        <group key={s.body.id} position={s.position}>
          <BodyVisual body={s.body} radius={s.radius} fieldPos={s.position} />
        </group>
      ))}
      {layout.moons.map((m) => (
        <MoonNode key={m.body.id} {...m} />
      ))}
      <GhostRing galaxyId={galaxyId} />
      <ConstellationEdges galaxyId={galaxyId} rootRef={groupRef} />
    </group>
  );
}

/**
 * The staging area, diegetically: candidates drift as translucent ghosts at
 * the galaxy's edge until confirmed, merged, or dismissed. Same visual for
 * manual flags, imports, and (Phase 6) LLM gap proposals.
 */
function GhostRing({ galaxyId }: { galaxyId: string }) {
  const bodies = useGraph((s) => s.bodies);
  const candidates = useMemo(() => candidatesOf(bodies, galaxyId), [bodies, galaxyId]);
  const driftRef = useRef<Group>(null);

  useFrame((_, dt) => {
    const k = useNav.getState().nav.kind;
    if (k === 'divingToBody' || k === 'body' || k === 'flyingOutToGalaxy') return;
    if (driftRef.current) driftRef.current.rotation.y += dt * 0.018;
  });

  if (candidates.length === 0) return null;
  return (
    <group ref={driftRef}>
      {candidates.map((b, i) => {
        const angle = i * GOLDEN_ANGLE + hash01(b.id) * 0.9;
        const r = 9.6 + hash01(b.id + ':r') * 1.6;
        const y = (hash01(b.id + ':y') - 0.5) * 2;
        return (
          <group key={b.id} position={[r * Math.cos(angle), y, r * Math.sin(angle)]}>
            <mesh>
              <sphereGeometry args={[0.22 + b.size * 0.35, 16, 8]} />
              <meshBasicMaterial color="#6a7894" transparent opacity={0.16} toneMapped={false} depthWrite={false} />
            </mesh>
            <Billboard position={[0, -0.75, 0]}>
              <Text font={LABEL_FONT_URL} fontSize={0.26} color="#7d8aa8" anchorX="center" anchorY="top" fillOpacity={0.3}>
                {b.title}
              </Text>
            </Billboard>
          </group>
        );
      })}
    </group>
  );
}

function MoonNode({ body, parent, orbitRadius, speed, phase, tilt, radius }: PlacedMoon) {
  const orbitRef = useRef<Group>(null);
  useFrame((_, dt) => {
    // Orbits hold still during an encounter — level 3 is intimate, not busy.
    const k = useNav.getState().nav.kind;
    if (k === 'divingToBody' || k === 'body' || k === 'flyingOutToGalaxy') return;
    if (orbitRef.current) orbitRef.current.rotation.y += dt * speed;
  });
  return (
    <group position={parent} rotation={[tilt, 0, 0]}>
      <group ref={orbitRef} rotation={[0, phase, 0]}>
        <group position={[orbitRadius, 0, 0]}>
          <BodyVisual body={body} radius={radius} />
        </group>
      </group>
    </group>
  );
}

/** Shared rendering for any knowledge body: lit core, halo, label. Light is always derived. */
function BodyVisual({
  body,
  radius,
  fieldPos = null,
}: {
  body: Body;
  radius: number;
  /** Stable position in the galaxy's field space; null for orbiting moons. */
  fieldPos?: [number, number, number] | null;
}) {
  const { intensity, color } = useMemo(() => lightFor(body, Date.now()), [body]);
  const gravityRef = useGravity('galaxy', body.id, fieldPos);
  const ringed = useFlags((s) => !!s.falseConfidence[body.id]);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const coreRef = useRef<MeshBasicMaterial>(null);
  const haloRef = useRef<SpriteMaterial>(null);
  const ringRef = useRef<MeshBasicMaterial>(null);
  const labelRef = useRef<any>(null);

  useEffect(() => {
    const g = gravityRef.current;
    if (!g) return;
    bodyAnchors.set(body.id, g);
    return () => {
      if (bodyAnchors.get(body.id) === g) bodyAnchors.delete(body.id);
    };
  }, [body.id, gravityRef]);

  const coreColor = useMemo(() => new Color(color).multiplyScalar(0.3 + intensity * 2.2), [color, intensity]);
  const haloColor = useMemo(() => new Color(color), [color]);
  const haloBase = 0.1 + intensity * 0.6;
  const haloScale = radius * (2.6 + intensity * 3.2);

  useFrame((_, dt) => {
    const visIn = smoothstep(0.45, 1, diveProgress.t);
    const focusId = encounterBodyId(useNav.getState().nav);
    const isEncounter = focusId === body.id;
    // The rest of the field recedes while one body is under assessment.
    const dim = focusId && !isEncounter ? 1 - 0.78 * bodyProgress.t : 1;
    // Live light reaction: answers pulse the focused body's glow, then settle.
    let pulse = 0;
    if (isEncounter) {
      encounterPulse.v *= Math.exp(-dt * 1.6);
      if (Math.abs(encounterPulse.v) < 0.01) encounterPulse.v = 0;
      pulse = encounterPulse.v;
    }
    const o = visIn * dim;
    if (coreRef.current) coreRef.current.opacity = o;
    // Up close the star resolves into a surface: its halo recedes with approach
    // so the encounter shows a body, not a wash of bloom.
    const haloProximity = isEncounter ? 1 - 0.8 * bodyProgress.t : 1;
    if (haloRef.current) haloRef.current.opacity = Math.max(0, (haloBase + 0.45 * pulse) * o * haloProximity);
    if (ringRef.current) ringRef.current.opacity = 0.4 * o;
    if (labelRef.current) labelRef.current.fillOpacity = 0.55 * o * (isEncounter ? 1 - bodyProgress.t : 1);
  });

  return (
    <group
      ref={gravityRef}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!pointerEnv.coarse) setFocus('galaxy', body.id, fieldPos);
      }}
      onPointerOut={() => {
        setHovered(false);
        if (!pointerEnv.coarse) clearFocus('galaxy', body.id);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (useNav.getState().nav.kind !== 'galaxy') return;
        // Touch: first tap magnifies, second tap dives into the assessment.
        if (pointerEnv.coarse && magnifyFocus.galaxy.id !== body.id) {
          setFocus('galaxy', body.id, fieldPos);
          return;
        }
        useNav.getState().requestBodyDive(body.id);
      }}
    >
      <mesh>
        <sphereGeometry args={[radius, 24, 12]} />
        <meshBasicMaterial ref={coreRef} color={coreColor} toneMapped={false} transparent />
      </mesh>
      {/* Invisible raycast proxy: keeps small bodies finger-tappable (mirrors GalaxyNode). */}
      <mesh visible={false}>
        <sphereGeometry args={[Math.max(radius * 2.2, 0.55), 12, 8]} />
      </mesh>
      {ringed && (
        // False confidence: evidence contradicted the self-rating. The ring stays
        // until the cosmos reloads; the dimmed earned light is the durable record.
        <mesh rotation={[Math.PI / 2.6, 0, 0.3]}>
          <torusGeometry args={[radius * 1.9, radius * 0.045, 8, 48]} />
          <meshBasicMaterial ref={ringRef} color="#b5543a" transparent opacity={0.4} toneMapped={false} depthWrite={false} />
        </mesh>
      )}
      <sprite scale={[haloScale, haloScale, 1]} raycast={() => null}>
        <spriteMaterial
          ref={haloRef}
          map={getHaloTexture()}
          color={haloColor}
          transparent
          opacity={haloBase}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <Billboard position={[0, -(radius + 0.55), 0]}>
        <Text
          ref={labelRef}
          font={LABEL_FONT_URL}
          fontSize={0.34}
          color="#9aa6c2"
          anchorX="center"
          anchorY="top"
          fillOpacity={0.55}
        >
          {body.title}
        </Text>
      </Billboard>
    </group>
  );
}
