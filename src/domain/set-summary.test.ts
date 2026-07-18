import { describe, expect, it } from 'vitest';

import { formatSetSummary } from './set-summary.ts';

describe('formatSetSummary', () => {
  it('summarizes empty sets', () => {
    expect(formatSetSummary([], 'kg')).toBe('No sets logged');
  });

  it('formats one set', () => {
    expect(formatSetSummary([{ weight: 10, reps: 10 }], 'kg')).toBe('10 kg x 10');
  });

  it('compresses repeated identical sets', () => {
    expect(
      formatSetSummary(
        [
          { weight: 10, reps: 10 },
          { weight: 10, reps: 10 },
        ],
        'kg',
      ),
    ).toBe('10 kg x 10 x 2');
  });

  it('summarizes same-weight sets with different reps', () => {
    expect(
      formatSetSummary(
        [
          { weight: 10, reps: 10 },
          { weight: 10, reps: 9 },
        ],
        'kg',
      ),
    ).toBe('10 kg x (10, 9)');
  });

  it('summarizes mixed-weight runs in logged order', () => {
    expect(
      formatSetSummary(
        [
          { weight: 10, reps: 10 },
          { weight: 10, reps: 10 },
          { weight: 12.5, reps: 8 },
          { weight: 12.5, reps: 7 },
          { weight: 10, reps: 9 },
        ],
        'kg',
      ),
    ).toBe('10 kg x 10 x 2, 12.5 kg x (8, 7), 10 kg x 9');
  });
});
