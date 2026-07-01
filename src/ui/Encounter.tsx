import { useEffect, useRef, useState } from 'react';
import { encounterBodyId, useNav } from '../state/nav';
import { useGraph } from '../state/store';
import { approvedItemsFor, draftItemsFor, useItems } from '../state/items';
import { useEncounter } from '../state/encounter';
import { draftQuestions, getApiKey } from '../llm/openrouter';
import { ApprovalGate } from './ApprovalGate';

/**
 * Level 3. The card floats at the bottom of the encounter; the star above
 * reacts live to every answer. Assessment only ever draws from the approved
 * deck — drafts go through the gate first.
 */
export function Encounter() {
  const nav = useNav((s) => s.nav);
  const bodyId = encounterBodyId(nav);
  const body = useGraph((s) => (bodyId ? s.bodies[bodyId] : undefined));
  const items = useItems((s) => s.items);
  const enc = useEncounter();
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const drafts = bodyId ? draftItemsFor(items, bodyId) : [];
  const approved = bodyId ? approvedItemsFor(items, bodyId) : [];

  // Begin when we arrive, when the gate first fills the deck, or when fresh
  // approvals land on a finished session; reset on leave.
  const prevApproved = useRef(approved.length);
  useEffect(() => {
    const grew = approved.length > prevApproved.current;
    prevApproved.current = approved.length;
    if (nav.kind === 'body' && bodyId) {
      const s = useEncounter.getState();
      if (drafts.length > 0 || approved.length === 0) return;
      const done = s.queue.length > 0 && s.index >= s.queue.length;
      if (s.bodyId !== bodyId || (done && grew)) s.begin(bodyId);
    } else if (nav.kind === 'galaxy' || nav.kind === 'universe') {
      useEncounter.getState().reset();
    }
  }, [nav, bodyId, drafts.length, approved.length]);

  if (nav.kind !== 'body' || !bodyId || !body) return null;

  const currentId = enc.queue[enc.index];
  const item = currentId ? items[currentId] : undefined;
  const sessionDone = enc.queue.length > 0 && enc.index >= enc.queue.length;

  const onDraft = async () => {
    setError(null);
    if (!getApiKey()) {
      setError('Add an OpenRouter key in settings (⚙, top right) to draft questions.');
      return;
    }
    setDrafting(true);
    try {
      const qs = await draftQuestions({ title: body.title, description: body.description, notes: body.notes });
      useItems.getState().addDrafts(bodyId, qs, 'llm');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="encounter">
      {drafts.length > 0 ? (
        <ApprovalGate drafts={drafts} />
      ) : item && !sessionDone ? (
        <div className="enc-card">
          <div className="enc-progress">
            {enc.index + 1} / {enc.queue.length}
          </div>
          <div className="enc-prompt">{item.prompt}</div>
          {item.type === 'quiz' && item.options ? (
            <div className="enc-options">
              {item.options.map((o) => (
                <button
                  key={o}
                  className={
                    'enc-option' +
                    (enc.revealed ? (o === item.answer ? ' is-correct' : ' is-dim') : '')
                  }
                  disabled={enc.revealed}
                  onClick={() => enc.grade(o === item.answer)}
                >
                  {o}
                </button>
              ))}
            </div>
          ) : !enc.revealed ? (
            <button className="enc-primary" onClick={enc.reveal}>
              reveal answer
            </button>
          ) : enc.lastResult === null ? (
            <>
              <div className="enc-answer">{item.answer}</div>
              <div className="enc-grade">
                <button onClick={() => enc.grade(true)}>knew it</button>
                <button onClick={() => enc.grade(false)}>missed it</button>
              </div>
            </>
          ) : null}
          {enc.lastResult !== null && (
            <div className={`enc-result is-${enc.lastResult}`}>
              {enc.lastResult === 'correct' ? 'the star brightens' : 'the star cools'}
              <button className="enc-primary" onClick={enc.next}>
                next
              </button>
            </div>
          )}
        </div>
      ) : sessionDone ? (
        <div className="enc-card">
          <div className="enc-prompt">
            {enc.correctCount} of {enc.queue.length} — light updated.
          </div>
          <div className="enc-grade">
            <button onClick={() => enc.begin(bodyId)}>assess again</button>
            <button onClick={() => void onDraft()} disabled={drafting}>
              {drafting ? 'drafting…' : 'draft more questions'}
            </button>
            <button onClick={() => useNav.getState().requestFlyOut()}>fly out</button>
          </div>
          {error && <div className="enc-error">{error}</div>}
        </div>
      ) : (
        <div className="enc-card">
          <div className="enc-prompt">This star has no approved questions yet.</div>
          <div className="enc-grade">
            <button className="enc-primary" onClick={() => void onDraft()} disabled={drafting}>
              {drafting ? 'drafting…' : 'draft questions'}
            </button>
            <button onClick={() => useNav.getState().requestFlyOut()}>fly out</button>
          </div>
          {error && <div className="enc-error">{error}</div>}
        </div>
      )}
    </div>
  );
}
