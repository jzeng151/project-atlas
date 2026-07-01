import { create } from 'zustand';

/**
 * Session-transient visual flags. False-confidence emerges from the assessment
 * loop: a body whose self-rating was contradicted by evidence gets a ring until
 * the cosmos is reloaded. (Persisting this across sessions isn't in the data
 * model — the dimmed, assessment-derived mastery itself is the durable record.)
 */
interface FlagsStore {
  falseConfidence: Record<string, true>;
  flagFalseConfidence: (bodyId: string) => void;
  /** Local-first must never fail silently: persistence trouble surfaces here. */
  persistError: string | null;
  setPersistError: (message: string) => void;
}

export const useFlags = create<FlagsStore>((set) => ({
  falseConfidence: {},
  flagFalseConfidence: (bodyId) =>
    set((s) => ({ falseConfidence: { ...s.falseConfidence, [bodyId]: true } })),
  persistError: null,
  setPersistError: (message) => set({ persistError: message }),
}));
