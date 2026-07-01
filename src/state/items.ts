import { create } from 'zustand';
import type { AssessmentItem } from '../model/types';
import { SEED_ITEMS } from '../model/seedItems';
import type { DraftQuestion } from '../llm/openrouter';

const byId = (items: AssessmentItem[]): Record<string, AssessmentItem> =>
  Object.fromEntries(items.map((i) => [i.id, i]));

let draftCounter = 0;

interface ItemsStore {
  items: Record<string, AssessmentItem>;
  /** New drafts arrive unapproved — the gate decides what may assess you. */
  addDrafts: (bodyId: string, drafts: DraftQuestion[], source: AssessmentItem['source']) => void;
  setStatus: (id: string, status: AssessmentItem['status']) => void;
  editItem: (id: string, patch: Partial<Pick<AssessmentItem, 'prompt' | 'answer' | 'options'>>) => void;
  recordResult: (id: string, correct: boolean, at: string) => void;
  /** Cascade for body/galaxy deletion — pass every deleted body id. */
  removeForBodies: (bodyIds: string[]) => void;
  /** Backup restore: full replace. */
  replaceItems: (items: AssessmentItem[]) => void;
}

export const useItems = create<ItemsStore>((set) => ({
  items: byId(SEED_ITEMS),
  addDrafts: (bodyId, drafts, source) =>
    set((s) => {
      const next = { ...s.items };
      for (const d of drafts) {
        const id = `draft-${Date.now()}-${draftCounter++}`;
        next[id] = { id, bodyId, type: d.type, prompt: d.prompt, answer: d.answer, options: d.options, source, status: 'draft', history: [] };
      }
      return { items: next };
    }),
  setStatus: (id, status) =>
    set((s) => (s.items[id] ? { items: { ...s.items, [id]: { ...s.items[id], status } } } : s)),
  editItem: (id, patch) =>
    set((s) => (s.items[id] ? { items: { ...s.items, [id]: { ...s.items[id], ...patch } } } : s)),
  recordResult: (id, correct, at) =>
    set((s) =>
      s.items[id]
        ? { items: { ...s.items, [id]: { ...s.items[id], history: [...s.items[id].history, { at, correct }] } } }
        : s,
    ),
  removeForBodies: (bodyIds) =>
    set((s) => {
      const dead = new Set(bodyIds);
      return { items: Object.fromEntries(Object.entries(s.items).filter(([, i]) => !dead.has(i.bodyId))) };
    }),
  replaceItems: (items) => set({ items: byId(items) }),
}));

export const approvedItemsFor = (items: Record<string, AssessmentItem>, bodyId: string): AssessmentItem[] =>
  Object.values(items).filter((i) => i.bodyId === bodyId && i.status === 'approved');

export const draftItemsFor = (items: Record<string, AssessmentItem>, bodyId: string): AssessmentItem[] =>
  Object.values(items).filter((i) => i.bodyId === bodyId && i.status === 'draft');
