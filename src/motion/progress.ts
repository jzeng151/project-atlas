/**
 * Per-frame transition progress, shared by mutation (not React state — this
 * changes at 60fps). Written only by the TransitionDirector; levels read it in
 * their own useFrame to fade/bloom.
 */

/** 0 = universe framing, 1 = galaxy framing. */
export const diveProgress = { t: 0 };

/** 0 = galaxy framing, 1 = intimate body framing (the assessment encounter). */
export const bodyProgress = { t: 0 };
