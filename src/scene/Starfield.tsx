import { Stars } from '@react-three/drei';

/** Cheap ambient depth. Deliberately sparse and desaturated — darkness is the default. */
export function Starfield() {
  return <Stars radius={260} depth={50} count={2200} factor={3.5} saturation={0} fade speed={0.4} />;
}
