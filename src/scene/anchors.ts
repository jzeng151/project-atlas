import type { Object3D } from 'three';

/**
 * Live scene handles for rendered bodies, keyed by body id. Constellation
 * edges read world positions from here each frame (bodies drift and orbit),
 * and the legend's fly-to targets them. Registered by BodyVisual on mount.
 */
export const bodyAnchors = new Map<string, Object3D>();
