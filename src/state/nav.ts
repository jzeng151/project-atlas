import { create } from 'zustand';

/**
 * Navigation state machine:
 *   universe ⇄ diving ⇄ galaxy ⇄ divingToBody ⇄ body
 * with the symmetric fly-out states. Hand-rolled on zustand — guarded
 * transitions, no statechart library until the complexity earns it.
 * Transitions are synchronous so input freezes at intent; the
 * TransitionDirector awaits level data before any flight starts.
 */
export type NavState =
  | { kind: 'universe' }
  | { kind: 'diving'; galaxyId: string }
  | { kind: 'galaxy'; galaxyId: string }
  | { kind: 'flyingOut'; galaxyId: string }
  | { kind: 'divingToBody'; galaxyId: string; bodyId: string }
  | { kind: 'body'; galaxyId: string; bodyId: string }
  | { kind: 'flyingOutToGalaxy'; galaxyId: string; bodyId: string };

interface NavStore {
  nav: NavState;
  /** Guarded: only from universe. */
  requestDive: (galaxyId: string) => void;
  /** Guarded: only from galaxy. The deepest zoom — into the assessment. */
  requestBodyDive: (bodyId: string) => void;
  /** One level up from wherever you are: body → galaxy, galaxy → universe. */
  requestFlyOut: () => void;
  /** Director bail-out: a dive that can't proceed returns to where it came from. */
  cancelFlight: () => void;
  /** Called by the TransitionDirector when the camera flight settles. */
  arrive: () => void;
}

export const useNav = create<NavStore>((set, get) => ({
  nav: { kind: 'universe' },
  requestDive: (galaxyId) => {
    if (get().nav.kind !== 'universe') return;
    set({ nav: { kind: 'diving', galaxyId } });
  },
  requestBodyDive: (bodyId) => {
    const { nav } = get();
    if (nav.kind !== 'galaxy') return;
    set({ nav: { kind: 'divingToBody', galaxyId: nav.galaxyId, bodyId } });
  },
  requestFlyOut: () => {
    const { nav } = get();
    if (nav.kind === 'galaxy') set({ nav: { kind: 'flyingOut', galaxyId: nav.galaxyId } });
    else if (nav.kind === 'body')
      set({ nav: { kind: 'flyingOutToGalaxy', galaxyId: nav.galaxyId, bodyId: nav.bodyId } });
  },
  cancelFlight: () => {
    const { nav } = get();
    if (nav.kind === 'diving') set({ nav: { kind: 'universe' } });
    else if (nav.kind === 'divingToBody') set({ nav: { kind: 'galaxy', galaxyId: nav.galaxyId } });
  },
  arrive: () => {
    const { nav } = get();
    if (nav.kind === 'diving') set({ nav: { kind: 'galaxy', galaxyId: nav.galaxyId } });
    else if (nav.kind === 'flyingOut') set({ nav: { kind: 'universe' } });
    else if (nav.kind === 'divingToBody')
      set({ nav: { kind: 'body', galaxyId: nav.galaxyId, bodyId: nav.bodyId } });
    else if (nav.kind === 'flyingOutToGalaxy') set({ nav: { kind: 'galaxy', galaxyId: nav.galaxyId } });
  },
}));

export const isTransitioning = (nav: NavState): boolean =>
  nav.kind === 'diving' ||
  nav.kind === 'flyingOut' ||
  nav.kind === 'divingToBody' ||
  nav.kind === 'flyingOutToGalaxy';

/** The galaxy whose content should be mounted (any state except pure universe). */
export const activeGalaxyId = (nav: NavState): string | null =>
  nav.kind === 'universe' ? null : nav.galaxyId;

/** The body at the center of the current (or arriving) assessment encounter. */
export const encounterBodyId = (nav: NavState): string | null =>
  nav.kind === 'divingToBody' || nav.kind === 'body' || nav.kind === 'flyingOutToGalaxy'
    ? nav.bodyId
    : null;

/** True while galaxy-level content should render at full presence. */
export const inGalaxySpace = (nav: NavState): boolean => nav.kind !== 'universe';
