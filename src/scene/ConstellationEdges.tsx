import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { Vector3, type Group, type InterleavedBufferAttribute } from 'three';
import type { Line2, LineSegments2 } from 'three-stdlib';
import { useGraph } from '../state/store';
import { diveProgress } from '../motion/progress';
import { smoothstep } from '../motion/springs';
import { bodyAnchors } from './anchors';

const tmpA = new Vector3();
const tmpB = new Vector3();

/**
 * Dim lines between related bodies inside a galaxy. Endpoints track the live
 * anchors each frame, so edges follow orbiting moons and magnify displacement.
 */
export function ConstellationEdges({
  galaxyId,
  rootRef,
}: {
  galaxyId: string;
  rootRef: RefObject<Group | null>;
}) {
  const edges = useGraph((s) => s.edges);
  const bodies = useGraph((s) => s.bodies);
  const lines = useMemo(
    () =>
      Object.values(edges).filter(
        (e) =>
          e.level === 'galaxy' &&
          bodies[e.source]?.galaxyId === galaxyId &&
          bodies[e.target]?.galaxyId === galaxyId,
      ),
    [edges, bodies, galaxyId],
  );
  const lineRefs = useRef<(Line2 | LineSegments2 | null)[]>([]);

  useFrame(() => {
    const root = rootRef.current;
    if (!root) return;
    const fade = smoothstep(0.5, 1, diveProgress.t);
    lines.forEach((e, i) => {
      const el = lineRefs.current[i];
      if (!el) return;
      const a = bodyAnchors.get(e.source);
      const b = bodyAnchors.get(e.target);
      if (!a || !b || fade <= 0.002) {
        el.visible = false;
        return;
      }
      a.getWorldPosition(tmpA);
      b.getWorldPosition(tmpB);
      root.worldToLocal(tmpA);
      root.worldToLocal(tmpB);
      // Write endpoints into the existing interleaved buffer instead of
      // setPositions(), which rebuilds buffers + bounding volumes per call —
      // a GC/upload storm once imports create dozens of edges.
      const start = el.geometry.getAttribute('instanceStart') as InterleavedBufferAttribute | undefined;
      if (!start) return;
      const arr = start.data.array as Float32Array;
      arr[0] = tmpA.x;
      arr[1] = tmpA.y;
      arr[2] = tmpA.z;
      arr[3] = tmpB.x;
      arr[4] = tmpB.y;
      arr[5] = tmpB.z;
      start.data.needsUpdate = true;
      el.visible = true;
      el.material.opacity = (0.06 + e.weight * 0.12) * fade;
    });
  });

  return (
    <group>
      {lines.map((e, i) => (
        <Line
          key={e.id}
          ref={(el) => {
            lineRefs.current[i] = el;
          }}
          points={[
            [0, 0, 0],
            [0, 0, 1],
          ]}
          color="#9fb4dd"
          lineWidth={1}
          transparent
          opacity={0}
          depthWrite={false}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
