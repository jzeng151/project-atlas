import { useEffect } from 'react';
import { useGraph } from '../state/store';
import { useFlags } from '../state/flags';
import { activeGalaxyId, encounterBodyId, useNav } from '../state/nav';

export function Hud() {
  const nav = useNav((s) => s.nav);
  const requestFlyOut = useNav((s) => s.requestFlyOut);
  const galaxies = useGraph((s) => s.galaxies);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useNav.getState().requestFlyOut();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const galaxyId = activeGalaxyId(nav);
  const bodyId = encounterBodyId(nav);
  const bodies = useGraph((s) => s.bodies);
  const location = bodyId
    ? (bodies[bodyId]?.title ?? '')
    : galaxyId
      ? (galaxies[galaxyId]?.title ?? '')
      : 'Universe';

  const persistError = useFlags((s) => s.persistError);

  return (
    <div className="hud">
      <div className="hud-title">MIND ATLAS</div>
      <div className="hud-location">{location}</div>
      {persistError && <div className="hud-warn">⚠ {persistError}</div>}
      {(nav.kind === 'galaxy' || nav.kind === 'body') && (
        <button className="hud-back" onClick={requestFlyOut}>
          ← {nav.kind === 'body' ? 'back to galaxy' : 'fly out'} <span>esc</span>
        </button>
      )}
      {nav.kind === 'universe' && (
        <div className="hud-hint">click a galaxy to dive in · drag to orbit · scroll to zoom</div>
      )}
      {nav.kind === 'galaxy' && <div className="hud-hint">fly into a body to test what you know</div>}
    </div>
  );
}
