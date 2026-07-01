import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useControls } from 'leva';

/**
 * Bloom is what makes earned light burn. Toggleable so we can A/B feel vs.
 * framerate — if it can't hold budget on mobile later, halo sprites already
 * carry the glow on their own.
 */
export function Effects() {
  const { bloom, intensity, threshold } = useControls('rendering', {
    bloom: true,
    intensity: { value: 1.1, min: 0, max: 3, step: 0.05 },
    threshold: { value: 0.5, min: 0, max: 1, step: 0.01 },
  });
  if (!bloom) return null;
  return (
    <EffectComposer>
      <Bloom mipmapBlur intensity={intensity} luminanceThreshold={threshold} luminanceSmoothing={0.18} />
    </EffectComposer>
  );
}
