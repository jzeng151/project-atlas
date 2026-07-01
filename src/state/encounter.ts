import { create } from 'zustand';
import type { MasterySource } from '../model/types';
import { approvedItemsFor, useItems } from './items';
import { useGraph } from './store';
import { useFlags } from './flags';
import { firePulse } from '../motion/pulse';

/** Max questions per visit — encounters stay intimate, not exhaustive. */
const SESSION_CAP = 7;
/** A self-rating contradicted by at least this much evidence gap rings the body. */
const FALSE_CONFIDENCE_GAP = 0.2;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface EncounterStore {
  bodyId: string | null;
  queue: string[];
  index: number;
  revealed: boolean;
  lastResult: 'correct' | 'miss' | null;
  correctCount: number;
  priorMastery: number;
  priorSource: MasterySource | null;
  /** Build a session from the approved deck. No-op if the deck is empty. */
  begin: (bodyId: string) => void;
  reveal: () => void;
  /** Flashcards are self-graded; quizzes pass the chosen option. */
  grade: (correct: boolean) => void;
  next: () => void;
  reset: () => void;
}

export const useEncounter = create<EncounterStore>((set, get) => ({
  bodyId: null,
  queue: [],
  index: 0,
  revealed: false,
  lastResult: null,
  correctCount: 0,
  priorMastery: 0,
  priorSource: null,
  begin: (bodyId) => {
    const approved = approvedItemsFor(useItems.getState().items, bodyId);
    if (approved.length === 0) return;
    // Ask least-recently-asked first, shuffled within that order.
    const ordered = shuffle(approved).sort(
      (a, b) => (a.history.at(-1)?.at ?? '').localeCompare(b.history.at(-1)?.at ?? ''),
    );
    const body = useGraph.getState().bodies[bodyId];
    set({
      bodyId,
      queue: ordered.slice(0, SESSION_CAP).map((i) => i.id),
      index: 0,
      revealed: false,
      lastResult: null,
      correctCount: 0,
      priorMastery: body?.mastery ?? 0,
      priorSource: body?.masterySource ?? null,
    });
  },
  reveal: () => set({ revealed: true }),
  grade: (correct) => {
    const { bodyId, queue, index, revealed } = get();
    const itemId = queue[index];
    if (!bodyId || !itemId || (get().lastResult !== null && revealed)) return;
    const at = new Date().toISOString();
    useItems.getState().recordResult(itemId, correct, at);
    useGraph.getState().applyAssessmentResult(bodyId, correct, at);
    firePulse(correct);
    set((s) => ({
      lastResult: correct ? 'correct' : 'miss',
      revealed: true,
      correctCount: s.correctCount + (correct ? 1 : 0),
    }));
    // The cosmos self-corrects: evidence far below a self-rating rings the body.
    const { priorSource, priorMastery } = get();
    const nowMastery = useGraph.getState().bodies[bodyId]?.mastery ?? 0;
    if (priorSource === 'self-rated' && nowMastery < priorMastery - FALSE_CONFIDENCE_GAP) {
      useFlags.getState().flagFalseConfidence(bodyId);
    }
  },
  next: () => set((s) => ({ index: s.index + 1, revealed: false, lastResult: null })),
  reset: () =>
    set({ bodyId: null, queue: [], index: 0, revealed: false, lastResult: null, correctCount: 0, priorSource: null }),
}));
