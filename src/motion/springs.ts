/**
 * The shared easing DNA. Every motion in the atlas — dives, blooms, and later
 * hover-magnify — steps through this one integrator so the whole cosmos shares
 * spring character. Springy, orbital, never linear.
 */
export interface SpringConfig {
  stiffness: number;
  damping: number;
}

/**
 * Tuning presets. Mutated live by leva (objects are shared by reference),
 * so tweaks apply mid-flight. Critical damping = 2·√stiffness.
 */
export const SPRINGS = {
  /** Committed, cinematic: the level dive. Slightly under critical for a hint of bloom overshoot. */
  dive: { stiffness: 16, damping: 7.2 },
  /** Snappy settle for small corrections (Phase 2 hover-magnify will start here). */
  settle: { stiffness: 60, damping: 16 },
} satisfies Record<string, SpringConfig>;

/** Semi-implicit Euler spring. Stepped from useFrame so it can drive camera poses, scales, and uniforms alike. */
export class Spring {
  value: number;
  velocity = 0;
  target: number;

  constructor(
    value: number,
    public config: SpringConfig,
  ) {
    this.value = value;
    this.target = value;
  }

  step(dt: number): number {
    // Clamp dt so tab-switch hitches don't explode the integration.
    const h = Math.min(dt, 1 / 30);
    const accel = (this.target - this.value) * this.config.stiffness - this.velocity * this.config.damping;
    this.velocity += accel * h;
    this.value += this.velocity * h;
    return this.value;
  }

  get settled(): boolean {
    return Math.abs(this.target - this.value) < 1e-3 && Math.abs(this.velocity) < 1e-3;
  }

  jump(v: number): void {
    this.value = v;
    this.target = v;
    this.velocity = 0;
  }
}

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
