import { beforeEach, describe, expect, it } from 'vitest';
import { activeGalaxyId, encounterBodyId, isTransitioning, useNav } from './nav';

describe('nav state machine', () => {
  beforeEach(() => {
    useNav.setState({ nav: { kind: 'universe' } });
  });

  it('dives only from universe', () => {
    useNav.getState().requestDive('gal-ml');
    expect(useNav.getState().nav).toEqual({ kind: 'diving', galaxyId: 'gal-ml' });

    useNav.getState().requestDive('gal-music');
    expect(useNav.getState().nav).toEqual({ kind: 'diving', galaxyId: 'gal-ml' });
  });

  it('flies out only from galaxy', () => {
    useNav.getState().requestFlyOut();
    expect(useNav.getState().nav.kind).toBe('universe');

    useNav.setState({ nav: { kind: 'diving', galaxyId: 'g' } });
    useNav.getState().requestFlyOut();
    expect(useNav.getState().nav.kind).toBe('diving');

    useNav.setState({ nav: { kind: 'galaxy', galaxyId: 'g' } });
    useNav.getState().requestFlyOut();
    expect(useNav.getState().nav).toEqual({ kind: 'flyingOut', galaxyId: 'g' });
  });

  it('arrive lands diving in the galaxy and flyingOut in the universe', () => {
    useNav.setState({ nav: { kind: 'diving', galaxyId: 'g' } });
    useNav.getState().arrive();
    expect(useNav.getState().nav).toEqual({ kind: 'galaxy', galaxyId: 'g' });

    useNav.setState({ nav: { kind: 'flyingOut', galaxyId: 'g' } });
    useNav.getState().arrive();
    expect(useNav.getState().nav).toEqual({ kind: 'universe' });
  });

  it('arrive is a no-op at rest', () => {
    useNav.getState().arrive();
    expect(useNav.getState().nav.kind).toBe('universe');

    useNav.setState({ nav: { kind: 'galaxy', galaxyId: 'g' } });
    useNav.getState().arrive();
    expect(useNav.getState().nav).toEqual({ kind: 'galaxy', galaxyId: 'g' });
  });

  it('dives into a body only from galaxy, and esc routes one level up', () => {
    useNav.getState().requestBodyDive('b1');
    expect(useNav.getState().nav.kind).toBe('universe');

    useNav.setState({ nav: { kind: 'galaxy', galaxyId: 'g' } });
    useNav.getState().requestBodyDive('b1');
    expect(useNav.getState().nav).toEqual({ kind: 'divingToBody', galaxyId: 'g', bodyId: 'b1' });

    useNav.getState().arrive();
    expect(useNav.getState().nav).toEqual({ kind: 'body', galaxyId: 'g', bodyId: 'b1' });

    useNav.getState().requestFlyOut();
    expect(useNav.getState().nav).toEqual({ kind: 'flyingOutToGalaxy', galaxyId: 'g', bodyId: 'b1' });

    useNav.getState().arrive();
    expect(useNav.getState().nav).toEqual({ kind: 'galaxy', galaxyId: 'g' });
  });

  it('exposes the encounter body through all body-level states', () => {
    expect(encounterBodyId({ kind: 'galaxy', galaxyId: 'g' })).toBeNull();
    expect(encounterBodyId({ kind: 'divingToBody', galaxyId: 'g', bodyId: 'b' })).toBe('b');
    expect(encounterBodyId({ kind: 'body', galaxyId: 'g', bodyId: 'b' })).toBe('b');
    expect(encounterBodyId({ kind: 'flyingOutToGalaxy', galaxyId: 'g', bodyId: 'b' })).toBe('b');
  });

  it('derives transition and active-galaxy state', () => {
    expect(isTransitioning({ kind: 'universe' })).toBe(false);
    expect(isTransitioning({ kind: 'diving', galaxyId: 'g' })).toBe(true);
    expect(isTransitioning({ kind: 'galaxy', galaxyId: 'g' })).toBe(false);
    expect(isTransitioning({ kind: 'flyingOut', galaxyId: 'g' })).toBe(true);

    expect(activeGalaxyId({ kind: 'universe' })).toBeNull();
    expect(activeGalaxyId({ kind: 'diving', galaxyId: 'g' })).toBe('g');
    expect(activeGalaxyId({ kind: 'galaxy', galaxyId: 'g' })).toBe('g');
    expect(activeGalaxyId({ kind: 'flyingOut', galaxyId: 'g' })).toBe('g');
  });
});
