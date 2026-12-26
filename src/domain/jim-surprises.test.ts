import { afterEach, describe, expect, it } from 'vitest';

import { isWorkoutJimPose, JIM_SPRITES } from '#/domain/jim-sprites.ts';
import {
  JIM_SURPRISES,
  pickAndRememberJimSurprise,
  pickJimSurprise,
} from '#/domain/jim-surprises.ts';

describe('JIM_SURPRISES catalog', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('registers every surprise pose in JIM_SPRITES with non-empty cheeky copy', () => {
    expect(JIM_SURPRISES).toHaveLength(9);

    const seenIds = new Set<string>();
    for (const surprise of JIM_SURPRISES) {
      expect(seenIds.has(surprise.id)).toBe(false);
      seenIds.add(surprise.id);

      expect(JIM_SPRITES[surprise.id]).toBeDefined();
      expect(isWorkoutJimPose(surprise.id)).toBe(false);
      expect(surprise.title.trim().length).toBeGreaterThan(0);
      expect(surprise.message.trim().length).toBeGreaterThan(0);
      expect(surprise.buttonLabel.trim().length).toBeGreaterThan(0);
    }

    expect(JIM_SPRITES['surprise-biscuits'].frames).toHaveLength(2);
    expect(JIM_SPRITES['surprise-biscuits'].fps).toBeGreaterThan(0);
  });

  it('avoids repeating the immediately previous surprise', () => {
    for (const previous of JIM_SURPRISES) {
      for (const sample of [0, 0.25, 0.5, 0.75, 0.99]) {
        const picked = pickJimSurprise(previous.id, () => sample);
        expect(picked.id).not.toBe(previous.id);
      }
    }
  });

  it('remembers the last picked surprise in localStorage so consecutive finishes differ', () => {
    const first = pickAndRememberJimSurprise(() => 0);
    const second = pickAndRememberJimSurprise(() => 0);
    expect(second.id).not.toBe(first.id);
  });
});
