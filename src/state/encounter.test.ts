import { beforeEach, describe, expect, it } from 'vitest';
import { useEncounter } from './encounter';
import { useGraph } from './store';
import { useItems } from './items';
import { useFlags } from './flags';
import type { AssessmentItem, Body } from '../model/types';

const testItem = (id: string, bodyId: string): AssessmentItem => ({
  id,
  bodyId,
  type: 'flashcard',
  prompt: 'p',
  answer: 'a',
  source: 'manual',
  status: 'approved',
  history: [],
});

describe('assessment write path', () => {
  beforeEach(() => {
    useEncounter.getState().reset();
    useFlags.setState({ falseConfidence: {} });
  });

  it('one answered question = one evidence step toward the score', () => {
    const before = useGraph.getState().bodies['ml-backprop'];
    useGraph.getState().applyAssessmentResult('ml-backprop', true, '2026-06-12T00:00:00Z');
    const after = useGraph.getState().bodies['ml-backprop'];
    expect(after.mastery).toBeCloseTo(before.mastery + 0.15 * (1 - before.mastery));
    expect(after.masterySource).toBe('assessment-derived');
    expect(after.evidenceCount).toBe(before.evidenceCount + 1);
    expect(after.lastAssessed).toBe('2026-06-12T00:00:00Z');
  });

  it('builds sessions from approved items only, capped', () => {
    useEncounter.getState().begin('ml-backprop');
    const s = useEncounter.getState();
    expect(s.queue.length).toBeGreaterThan(0);
    expect(s.queue.length).toBeLessThanOrEqual(7);
    for (const id of s.queue) expect(useItems.getState().items[id].status).toBe('approved');
  });

  it('rings a self-rated body when evidence contradicts the rating', () => {
    const body: Body = {
      ...useGraph.getState().bodies['ml-transformers'],
      mastery: 0.9,
      masterySource: 'self-rated',
    };
    useGraph.setState((s) => ({ bodies: { ...s.bodies, [body.id]: body } }));
    useItems.setState((s) => ({
      items: { ...s.items, t1: testItem('t1', body.id), t2: testItem('t2', body.id) },
    }));

    const enc = useEncounter.getState();
    enc.begin(body.id);
    useEncounter.getState().grade(false);
    expect(useFlags.getState().falseConfidence[body.id]).toBeUndefined(); // gap still small
    useEncounter.getState().next();
    useEncounter.getState().grade(false);
    expect(useFlags.getState().falseConfidence[body.id]).toBe(true); // cosmos self-corrects
    expect(useGraph.getState().bodies[body.id].masterySource).toBe('assessment-derived');
  });
});
