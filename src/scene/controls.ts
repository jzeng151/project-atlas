import type CameraControlsImpl from 'camera-controls';

/**
 * Shared handle to the active CameraControls instance. A plain module ref (not
 * React state) because the TransitionDirector drives it imperatively at 60fps.
 */
export const controlsRef: { current: CameraControlsImpl | null } = { current: null };
