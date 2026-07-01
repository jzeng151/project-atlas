import { describe, expect, it } from 'vitest';
import { buildUserPrompt, parseDraftResponse } from './openrouter';

describe('parseDraftResponse', () => {
  it('parses a clean response', () => {
    const drafts = parseDraftResponse(
      JSON.stringify({
        questions: [
          { type: 'flashcard', prompt: 'P?', answer: 'A.' },
          { type: 'quiz', prompt: 'Q?', answer: 'right', options: ['right', 'wrong1', 'wrong2', 'wrong3'] },
        ],
      }),
    );
    expect(drafts).toHaveLength(2);
    expect(drafts[1].options).toContain('right');
  });

  it('strips markdown fences and surrounding prose', () => {
    const drafts = parseDraftResponse(
      'Here you go:\n```json\n{"questions":[{"type":"flashcard","prompt":"P?","answer":"A."}]}\n```',
    );
    expect(drafts).toHaveLength(1);
  });

  it('drops quiz items whose options do not contain the answer', () => {
    const drafts = parseDraftResponse(
      JSON.stringify({
        questions: [
          { type: 'quiz', prompt: 'Q?', answer: 'missing', options: ['a', 'b'] },
          { type: 'flashcard', prompt: 'P?', answer: 'A.' },
        ],
      }),
    );
    expect(drafts).toHaveLength(1);
    expect(drafts[0].type).toBe('flashcard');
  });

  it('drops malformed items and throws when nothing survives', () => {
    expect(() => parseDraftResponse('{"questions":[{"type":"quiz","prompt":""}]}')).toThrow(/no usable/i);
    expect(() => parseDraftResponse('not json at all')).toThrow();
  });
});

describe('buildUserPrompt', () => {
  it('truncates long notes to keep the call thin', () => {
    const prompt = buildUserPrompt({ title: 'T', description: 'D', notes: 'x'.repeat(10000) }, 5);
    expect(prompt.length).toBeLessThan(5000);
    expect(prompt).toContain('Write 5 questions');
  });
});
