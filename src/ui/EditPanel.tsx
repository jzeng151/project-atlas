import { useState } from 'react';
import { LOCAL_OWNER, type Body, type Galaxy } from '../model/types';
import { activeGalaxyId, useNav } from '../state/nav';
import { bodiesOf, useGraph } from '../state/store';
import { useItems } from '../state/items';

/**
 * Direct CRUD: place and rate yourself. Manual edits set masterySource back to
 * self-rated — provisional light until the next assessment earns it.
 */
export function EditPanel() {
  const nav = useNav((s) => s.nav);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | 'new' | null>(null);

  if (nav.kind !== 'universe' && nav.kind !== 'galaxy') return null;
  const galaxyId = activeGalaxyId(nav);

  if (!open) {
    return (
      <button className="panel-toggle edit-toggle" onClick={() => setOpen(true)}>
        edit
      </button>
    );
  }
  return (
    <div className="side-panel">
      <div className="panel-head">
        <span>{galaxyId ? 'bodies' : 'galaxies'}</span>
        <button onClick={() => { setOpen(false); setEditing(null); }}>×</button>
      </div>
      {galaxyId ? (
        <BodyList galaxyId={galaxyId} editing={editing} setEditing={setEditing} />
      ) : (
        <GalaxyList editing={editing} setEditing={setEditing} />
      )}
    </div>
  );
}

function GalaxyList({ editing, setEditing }: { editing: string | 'new' | null; setEditing: (v: string | 'new' | null) => void }) {
  const galaxies = useGraph((s) => s.galaxies);
  const deleteGalaxy = useGraph((s) => s.deleteGalaxy);
  const removeForBodies = useItems((s) => s.removeForBodies);
  return (
    <>
      {Object.values(galaxies).map((g) =>
        editing === g.id ? (
          <GalaxyForm key={g.id} galaxy={g} onDone={() => setEditing(null)} />
        ) : (
          <div key={g.id} className="panel-row">
            <span className="panel-dot" style={{ background: g.color }} />
            <span className="panel-name">{g.title}</span>
            <button onClick={() => setEditing(g.id)}>edit</button>
            <button
              onClick={() => {
                if (!confirm(`Delete "${g.title}" and everything in it?`)) return;
                const bodyIds = Object.values(useGraph.getState().bodies)
                  .filter((b) => b.galaxyId === g.id)
                  .map((b) => b.id);
                deleteGalaxy(g.id);
                removeForBodies(bodyIds);
              }}
            >
              ✕
            </button>
          </div>
        ),
      )}
      {editing === 'new' ? (
        <GalaxyForm onDone={() => setEditing(null)} />
      ) : (
        <button className="panel-add" onClick={() => setEditing('new')}>
          + galaxy
        </button>
      )}
    </>
  );
}

function GalaxyForm({ galaxy, onDone }: { galaxy?: Galaxy; onDone: () => void }) {
  const upsertGalaxy = useGraph((s) => s.upsertGalaxy);
  const count = Object.keys(useGraph.getState().galaxies).length;
  const [title, setTitle] = useState(galaxy?.title ?? '');
  const [description, setDescription] = useState(galaxy?.description ?? '');
  const [color, setColor] = useState(galaxy?.color ?? '#8fb4e8');
  return (
    <div className="panel-form">
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="title" />
      <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="description" />
      <label className="panel-color">
        color <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </label>
      <div className="panel-actions">
        <button
          disabled={!title.trim()}
          onClick={() => {
            const angle = count * 2.39996 + 0.8;
            upsertGalaxy(
              galaxy
                ? { ...galaxy, title: title.trim(), description, color }
                : {
                    id: crypto.randomUUID(),
                    ownerId: LOCAL_OWNER,
                    title: title.trim(),
                    description,
                    color,
                    position: [Math.cos(angle) * 30, (Math.sin(count * 1.7) - 0.5) * 8, Math.sin(angle) * 30],
                    mastery: 0,
                    edges: [],
                  },
            );
            onDone();
          }}
        >
          save
        </button>
        <button onClick={onDone}>cancel</button>
      </div>
    </div>
  );
}

function BodyList({ galaxyId, editing, setEditing }: { galaxyId: string; editing: string | 'new' | null; setEditing: (v: string | 'new' | null) => void }) {
  const bodies = useGraph((s) => s.bodies);
  const deleteBody = useGraph((s) => s.deleteBody);
  const removeForBodies = useItems((s) => s.removeForBodies);
  const confirmed = bodiesOf(bodies, galaxyId);
  return (
    <>
      {confirmed.map((b) =>
        editing === b.id ? (
          <BodyForm key={b.id} galaxyId={galaxyId} body={b} stars={confirmed} onDone={() => setEditing(null)} />
        ) : (
          <div key={b.id} className="panel-row">
            <span className="panel-name">{b.title}</span>
            <button onClick={() => setEditing(b.id)}>edit</button>
            <button
              onClick={() => {
                if (confirm(`Delete "${b.title}" and its questions?`)) {
                  deleteBody(b.id);
                  removeForBodies([b.id]);
                }
              }}
            >
              ✕
            </button>
          </div>
        ),
      )}
      {editing === 'new' ? (
        <BodyForm galaxyId={galaxyId} stars={confirmed} onDone={() => setEditing(null)} />
      ) : (
        <button className="panel-add" onClick={() => setEditing('new')}>
          + body
        </button>
      )}
    </>
  );
}

function BodyForm({ galaxyId, body, stars, onDone }: { galaxyId: string; body?: Body; stars: Body[]; onDone: () => void }) {
  const upsertBody = useGraph((s) => s.upsertBody);
  const [title, setTitle] = useState(body?.title ?? '');
  const [description, setDescription] = useState(body?.description ?? '');
  const [notes, setNotes] = useState(body?.notes ?? '');
  const [size, setSize] = useState(body?.size ?? 0.5);
  const [mastery, setMastery] = useState(body?.mastery ?? 0);
  const [orbits, setOrbits] = useState(body?.orbits ?? '');
  const [candidate, setCandidate] = useState(body ? body.status === 'candidate' : false);

  return (
    <div className="panel-form">
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="title" />
      <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="description" />
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="notes (question drafting reads these)" rows={3} />
      <label>
        significance {size.toFixed(2)}
        <input type="range" min={0.1} max={1} step={0.05} value={size} onChange={(e) => setSize(Number(e.target.value))} />
      </label>
      <label>
        self-rated mastery {mastery.toFixed(2)} <em>(provisional — assessment earns light)</em>
        <input type="range" min={0} max={1} step={0.05} value={mastery} onChange={(e) => setMastery(Number(e.target.value))} />
      </label>
      <label>
        orbits
        <select value={orbits} onChange={(e) => setOrbits(e.target.value)}>
          <option value="">— none (star) —</option>
          {stars
            .filter((s) => !s.orbits && s.id !== body?.id)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
        </select>
      </label>
      <label className="panel-check">
        <input type="checkbox" checked={candidate} onChange={(e) => setCandidate(e.target.checked)} />
        ghost (unconfirmed candidate)
      </label>
      <div className="panel-actions">
        <button
          disabled={!title.trim()}
          onClick={() => {
            const now = new Date().toISOString();
            const masteryChanged = !body || body.mastery !== mastery;
            upsertBody({
              id: body?.id ?? crypto.randomUUID(),
              ownerId: body?.ownerId ?? LOCAL_OWNER,
              galaxyId,
              title: title.trim(),
              description,
              size,
              mastery,
              masterySource: masteryChanged ? 'self-rated' : (body?.masterySource ?? 'self-rated'),
              evidenceCount: body?.evidenceCount ?? 0,
              lastTouched: now,
              lastAssessed: masteryChanged ? null : (body?.lastAssessed ?? null),
              orbits: orbits || undefined,
              notes,
              edges: body?.edges ?? [],
              status: candidate ? 'candidate' : 'confirmed',
            });
            onDone();
          }}
        >
          save
        </button>
        <button onClick={onDone}>cancel</button>
      </div>
    </div>
  );
}
