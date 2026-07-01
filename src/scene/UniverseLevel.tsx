import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Line, Text, useCursor } from '@react-three/drei';
import { AdditiveBlending, Color, type Group, type MeshBasicMaterial, type SpriteMaterial } from 'three';
import type { Line2, LineSegments2 } from 'three-stdlib';
import { bodiesOf, useGraph } from '../state/store';
import { activeGalaxyId, useNav } from '../state/nav';
import { aggregateLight } from '../model/mastery';
import { diveProgress } from '../motion/progress';
import { smoothstep } from '../motion/springs';
import { clearFocus, magnifyFocus, pointerEnv, setFocus } from '../motion/magnify';
import { useGravity } from '../motion/useGravity';
import { getHaloTexture } from './halo';
import { LABEL_FONT_URL } from '../ui/font';
import type { Galaxy } from '../model/types';

/** Level 1: the universe. Galaxies as glowing domains, edges between them. */
export function UniverseLevel() {
  const galaxies = useGraph((s) => s.galaxies);
  const list = useMemo(() => Object.values(galaxies), [galaxies]);
  return (
    <group>
      {list.map((g) => (
        <GalaxyNode key={g.id} galaxy={g} />
      ))}
      <UniverseEdges />
    </group>
  );
}

function GalaxyNode({ galaxy }: { galaxy: Galaxy }) {
  const requestDive = useNav((s) => s.requestDive);
  const navKind = useNav((s) => s.nav.kind);
  const isTarget = useNav((s) => activeGalaxyId(s.nav) === galaxy.id);
  const bodies = useGraph((s) => s.bodies);
  const galaxyBodies = useMemo(() => bodiesOf(bodies, galaxy.id), [bodies, galaxy.id]);
  // `now` matters once decay lands (Phase 4); per-render resolution is plenty.
  const light = useMemo(() => aggregateLight(galaxyBodies, Date.now()), [galaxyBodies]);

  const [hovered, setHovered] = useState(false);
  useCursor(hovered && navKind === 'universe');

  const gravityRef = useGravity('universe', galaxy.id, galaxy.position);
  const groupRef = useRef<Group>(null);
  const coreRef = useRef<MeshBasicMaterial>(null);
  const haloRef = useRef<SpriteMaterial>(null);
  // troika Text instance; drei types the ref loosely, fillOpacity is a troika prop
  const labelRef = useRef<any>(null);

  const radius = 0.9 + Math.min(1.2, galaxyBodies.length * 0.13);
  const haloScale = radius * (4.5 + light * 4);
  const haloBase = 0.22 + light * 0.6;
  const coreColor = useMemo(() => new Color(galaxy.color).multiplyScalar(0.35 + light * 1.5), [galaxy.color, light]);
  const haloColor = useMemo(() => new Color(galaxy.color).multiplyScalar(0.5 + light), [galaxy.color, light]);

  useFrame(() => {
    const t = diveProgress.t;
    // The dive target holds its light while the rest of the field recedes.
    const fade = isTarget ? 1 - smoothstep(0.45, 0.85, t) : 1 - smoothstep(0.08, 0.5, t);
    const g = groupRef.current;
    if (!g) return;
    g.visible = fade > 0.002;
    if (coreRef.current) coreRef.current.opacity = fade;
    if (haloRef.current) haloRef.current.opacity = haloBase * fade;
    if (labelRef.current) labelRef.current.fillOpacity = 0.6 * fade;
  });

  return (
    <group
      ref={groupRef}
      position={galaxy.position}
      onClick={(e) => {
        e.stopPropagation();
        if (navKind !== 'universe') return;
        // Touch: first tap magnifies, second tap dives.
        if (pointerEnv.coarse && magnifyFocus.universe.id !== galaxy.id) {
          setFocus('universe', galaxy.id, galaxy.position);
          return;
        }
        requestDive(galaxy.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (!pointerEnv.coarse) setFocus('universe', galaxy.id, galaxy.position);
      }}
      onPointerOut={() => {
        setHovered(false);
        if (!pointerEnv.coarse) clearFocus('universe', galaxy.id);
      }}
    >
      <group ref={gravityRef}>
      <mesh>
        <sphereGeometry args={[radius, 32, 16]} />
        <meshBasicMaterial ref={coreRef} color={coreColor} toneMapped={false} transparent />
      </mesh>
      {/* Invisible raycast proxy: keeps the tap target finger-sized on touch. */}
      <mesh visible={false}>
        <sphereGeometry args={[radius * 2.2, 12, 8]} />
      </mesh>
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
      <Billboard position={[0, -(radius + 1.1), 0]}>
        <Text
          ref={labelRef}
          font={LABEL_FONT_URL}
          fontSize={0.85}
          color="#aab4cf"
          anchorX="center"
          anchorY="top"
          fillOpacity={0.6}
        >
          {galaxy.title}
        </Text>
      </Billboard>
      </group>
    </group>
  );
}

function UniverseEdges() {
  const galaxies = useGraph((s) => s.galaxies);
  const edges = useGraph((s) => s.edges);
  const lines = useMemo(
    () =>
      Object.values(edges)
        .filter((e) => e.level === 'universe')
        .flatMap((e) => {
          const a = galaxies[e.source];
          const b = galaxies[e.target];
          if (!a || !b) return [];
          return [{ id: e.id, base: 0.08 + e.weight * 0.12, points: [a.position, b.position] }];
        }),
    [edges, galaxies],
  );
  const lineRefs = useRef<(Line2 | LineSegments2 | null)[]>([]);

  useFrame(() => {
    const fade = 1 - smoothstep(0.08, 0.5, diveProgress.t);
    lineRefs.current.forEach((el, i) => {
      const line = lines[i];
      if (!el || !line) return;
      el.visible = fade > 0.002;
      el.material.opacity = line.base * fade;
    });
  });

  return (
    <group>
      {lines.map((l, i) => (
        <Line
          key={l.id}
          ref={(el) => {
            lineRefs.current[i] = el;
          }}
          points={l.points}
          color="#8fa3c8"
          lineWidth={1}
          transparent
          opacity={l.base}
          depthWrite={false}
        />
      ))}
    </group>
  );
}
