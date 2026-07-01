import { useMemo, useState } from 'react';
import { activeGalaxyId, useNav } from '../state/nav';
import { bodiesOf, candidatesOf, useGraph } from '../state/store';
import { useItems } from '../state/items';
import { proposeGaps } from '../llm/gaps';
import { getApiKey } from '../llm/openrouter';
import { LOCAL_OWNER } from '../model/types';

/**
 * The staging area: candidates wait at the galaxy's edge until confirmed,
 * merged into an existing body, or dismissed. Nothing unconfirmed joins the
 * universe. Also hosts the unknown-unknowns engine: LLM gap proposals arrive
 * here as more dim matter, never directly into the cosmos.
 */
export function StagingPanel() {
  const nav = useNav((s) => s.nav);
  const bodies = useGraph((s) => s.bodies);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const galaxyId = nav.kind === 'galaxy' ? activeGalaxyId(nav) : null;
  const candidates = useMemo(() => (galaxyId ? candidatesOf(bodies, galaxyId) : []), [bodies, galaxyId]);

  if (!galaxyId) return null;

  const discoverGaps = async () => {
    setError(null);
    if (!getApiKey()) {
      setError('Add an OpenRouter key in settings (⚙) first.');
      return;
    }
    setBusy(true);
    try {
      const galaxy = useGraph.getState().galaxies[galaxyId];
      const existingTitles = [
        ...bodiesOf(useGraph.getState().bodies, galaxyId).map((b) => b.title),
        ...candidates.map((c) => c.title),
      ];
      const gaps = await proposeGaps({ title: galaxy.title, description: galaxy.description }, existingTitles);
      const now = new Date().toISOString();
      // Dedup against existing titles AND within the batch itself.
      const taken = new Set(existingTitles.map((t) => t.toLowerCase()));
      for (const gap of gaps) {
        const key = gap.title.toLowerCase();
        if (taken.has(key)) continue;
        taken.add(key);
        useGraph.getState().upsertBody({
          id: crypto.randomUUID(),
          ownerId: LOCAL_OWNER,
          galaxyId,
          title: gap.title,
          description: '',
          size: 0.5,
          mastery: 0,
          masterySource: 'self-rated',
          evidenceCount: 0,
          lastTouched: now,
          lastAssessed: null,
          notes: `LLM gap proposal: ${gap.reason}`,
          edges: [],
          status: 'candidate',
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button className="panel-toggle staging-toggle" onClick={() => setOpen(true)}>
        ✦ {candidates.length > 0 ? `${candidates.length} candidate${candidates.length === 1 ? '' : 's'}` : 'staging'}
      </button>
    );
  }

  return (
    <div className="side-panel staging-panel">
      <div className="panel-head">
        <span>staging</span>
        <button onClick={() => setOpen(false)}>×</button>
      </div>
      {candidates.length === 0 && <div className="panel-empty">No unconfirmed matter here.</div>}
      {candidates.map((c) => (
        <CandidateRow key={c.id} candidateId={c.id} galaxyId={galaxyId} />
      ))}
      <button className="panel-add" onClick={() => void discoverGaps()} disabled={busy}>
        {busy ? 'asking the void…' : '✨ discover gaps (LLM)'}
      </button>
      {error && <div className="enc-error">{error}</div>}
    </div>
  );
}

function CandidateRow({ candidateId, galaxyId }: { candidateId: string; galaxyId: string }) {
  const bodies = useGraph((s) => s.bodies);
  const candidate = bodies[candidateId];
  const confirmBody = useGraph((s) => s.confirmBody);
  const mergeBody = useGraph((s) => s.mergeBody);
  const deleteBody = useGraph((s) => s.deleteBody);
  const removeForBodies = useItems((s) => s.removeForBodies);
  const [merging, setMerging] = useState(false);
  if (!candidate) return null;

  const targets = bodiesOf(bodies, galaxyId);
  return (
    <div className="panel-form candidate-row">
      <div className="panel-name">{candidate.title}</div>
      {candidate.notes && <div className="candidate-notes">{candidate.notes.slice(0, 140)}</div>}
      {merging ? (
        <select
          autoFocus
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) mergeBody(candidateId, e.target.value, new Date().toISOString());
            setMerging(false);
          }}
        >
          <option value="" disabled>
            merge into…
          </option>
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      ) : (
        <div className="panel-actions">
          <button onClick={() => confirmBody(candidateId, new Date().toISOString())}>confirm</button>
          <button onClick={() => setMerging(true)} disabled={targets.length === 0}>
            merge
          </button>
          <button
            onClick={() => {
              deleteBody(candidateId);
              removeForBodies([candidateId]);
            }}
          >
            dismiss
          </button>
        </div>
      )}
    </div>
  );
}
