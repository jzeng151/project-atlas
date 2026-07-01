import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { useNav } from './state/nav';
import { useGraph } from './state/store';
import { controlsRef } from './scene/controls';
import { pointerEnv } from './motion/magnify';
import { bodyAnchors } from './scene/anchors';
import { useFlags } from './state/flags';
import { initPersistence } from './persist/wire';
import './styles.css';

// Local-first: hydrate from IndexedDB (seeding on first run) and start the
// write-through. Rendering proceeds immediately; dives await hydration. If
// storage is unavailable, degrade to in-memory and say so — never hang dives.
initPersistence().catch((e: unknown) => {
  console.error('Mind Atlas: persistence unavailable, running in-memory', e);
  useGraph.setState({ ensureGalaxyLoaded: async () => {} });
  useFlags.getState().setPersistError('Storage unavailable — changes will not survive a reload.');
});

// Dev-only console handle for tuning and scripted verification.
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).atlas = { useNav, useGraph, controlsRef, pointerEnv, bodyAnchors };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
