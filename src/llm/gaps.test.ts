import { describe, expect, it } from 'vitest';
import { parseGapsResponse } from './gaps';

describe('parseGapsResponse', () => {
  it('parses fenced gap proposals and trims oversized fields', () => {
    const gaps = parseGapsResponse(
      '```json\n{"gaps":[{"title":"Regularization","reason":"' + 'r'.repeat(400) + '"},{"title":"  "},{"reason":"no title"}]}\n```',
    );
    expect(gaps).toHaveLength(1);
    expect(gaps[0].title).toBe('Regularization');
    expect(gaps[0].reason.length).toBeLessThanOrEqual(300);
  });

  it('throws when nothing usable comes back', () => {
    expect(() => parseGapsResponse('{"gaps":[]}')).toThrow(/no usable/i);
    expect(() => parseGapsResponse('plain prose')).toThrow();
  });
});
