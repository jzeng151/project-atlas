/**
 * Knowledge cools. Evidence keeps full strength for a grace period after
 * assessment, then halves on a fixed half-life, floored so an old bright star
 * dims invitingly rather than going dark — the dimming is the re-test invite.
 */
export const DECAY = {
  graceDays: 21,
  halfLifeDays: 120,
  /** Fraction of stored mastery retained at infinite age. */
  floor: 0.35,
};

const MS_PER_DAY = 86_400_000;

export function decayFactor(lastAssessed: string | null, now: number): number {
  if (!lastAssessed) return 1; // nothing earned yet — provisional dimming already applies
  const ageDays = (now - Date.parse(lastAssessed)) / MS_PER_DAY;
  if (!Number.isFinite(ageDays) || ageDays <= DECAY.graceDays) return 1;
  const overdue = ageDays - DECAY.graceDays;
  return DECAY.floor + (1 - DECAY.floor) * Math.pow(2, -overdue / DECAY.halfLifeDays);
}

/** True when decay has visibly set in — drives the "cooling" invite state. */
export function isDecayed(lastAssessed: string | null, now: number): boolean {
  return decayFactor(lastAssessed, now) < 0.93;
}
