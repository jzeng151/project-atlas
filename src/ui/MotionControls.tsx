import { useControls } from 'leva';
import { MAGNIFY } from '../motion/magnify';

/** Live tuning for the gravitational magnify — Phase 2's "tuned until it feels right". */
export function MotionControls() {
  useControls('motion · magnify', {
    radius: {
      value: MAGNIFY.radius,
      min: 1,
      max: 12,
      step: 0.1,
      onChange: (v: number) => {
        MAGNIFY.radius = v;
      },
    },
    swell: {
      value: MAGNIFY.swell,
      min: 1,
      max: 2.5,
      step: 0.05,
      onChange: (v: number) => {
        MAGNIFY.swell = v;
      },
    },
    push: {
      value: MAGNIFY.push,
      min: 0,
      max: 1,
      step: 0.02,
      onChange: (v: number) => {
        MAGNIFY.push = v;
      },
    },
    stiffness: {
      value: MAGNIFY.spring.stiffness,
      min: 5,
      max: 200,
      step: 1,
      onChange: (v: number) => {
        MAGNIFY.spring.stiffness = v;
      },
    },
    damping: {
      value: MAGNIFY.spring.damping,
      min: 2,
      max: 40,
      step: 0.5,
      onChange: (v: number) => {
        MAGNIFY.spring.damping = v;
      },
    },
  });
  return null;
}
