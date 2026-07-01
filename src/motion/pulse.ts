/**
 * Live light reaction during an encounter: +1 on a correct answer, -1 on a
 * miss. The focused body reads it each frame, applies it to its glow, and
 * decays it back to rest. Mutable module state — this moves at answer speed,
 * not render speed.
 */
export const encounterPulse = { v: 0 };

export function firePulse(correct: boolean): void {
  encounterPulse.v = correct ? 1 : -1;
}
