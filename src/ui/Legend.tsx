import { useRef } from 'react';
import { Vector3 } from 'three';
import { MASTERY_LEVELS, aggregateMastery, effectiveMastery, masteryLevelFor } from '../model/mastery';
import { bodiesOf, useGraph } from '../state/store';
import { useNav } from '../state/nav';
import { bodyAnchors } from '../scene/anchors';
import { controlsRef } from '../scene/controls';

const FLY_DISTANCE = { universe: 34, galaxy: 7 };

/**
 * The temperature scale, made navigable: clicking a level flies the camera to
 * the next body (or galaxy) at that mastery level — including the dark ones.
 * That's the point: gaps are destinations too.
 */
export function Legend() {
  const nav = useNav((s) => s.nav);
  const cycle = useRef<Record<string, number>>({});

  if (nav.kind !== 'universe' && nav.kind !== 'galaxy') return null;

  const flyTo = (levelId: string) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const { galaxies, bodies } = useGraph.getState();
    const now = Date.now();
    const level = nav.kind === 'universe' ? 'universe' : 'galaxy';

    const targets: Vector3[] =
      level === 'universe'
        ? Object.values(galaxies)
            .filter((g) => masteryLevelFor(aggregateMastery(bodiesOf(bodies, g.id), now)).id === levelId)
            .map((g) => new Vector3(...g.position))
        : bodiesOf(bodies, (nav as { galaxyId: string }).galaxyId)
            .filter((b) => masteryLevelFor(effectiveMastery(b, now)).id === levelId)
            .flatMap((b) => {
              const anchor = bodyAnchors.get(b.id);
              return anchor ? [anchor.getWorldPosition(new Vector3())] : [];
            });
    if (targets.length === 0) return;

    const key = `${level}:${levelId}`;
    const i = (cycle.current[key] ?? 0) % targets.length;
    cycle.current[key] = i + 1;
    const target = targets[i];

    const camPos = controls.getPosition(new Vector3(), false);
    const dir = camPos.sub(target);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0.3, 1);
    dir.normalize();
    const pos = target.clone().addScaledVector(dir, FLY_DISTANCE[level]);
    void controls.setLookAt(pos.x, pos.y, pos.z, target.x, target.y, target.z, true);
  };

  return (
    <div className="legend">
      {MASTERY_LEVELS.map((l) => (
        <button key={l.id} className="legend-chip" onClick={() => flyTo(l.id)} title={`fly to next: ${l.label}`}>
          <span className="legend-dot" style={{ background: l.color, opacity: 0.25 + l.lightIntensity * 0.75 }} />
          {l.label}
        </button>
      ))}
      <span className="legend-note">dimmer = self-rated, unproven</span>
    </div>
  );
}
