import { afterEach, describe, expect, it } from 'vitest';

import { isWorkoutJimPose, JIM_SPRITES } from '#/domain/jim-sprites.ts';
import {
  clearDailySurpriseAftermath,
  DAILY_SURPRISE_AFTERMATH_STORAGE_KEY,
  getJimHomeAftermath,
  getJimSurpriseReaction,
  JIM_HOME_AFTERMATHS,
  JIM_SURPRISE_REACTIONS,
  JIM_SURPRISES,
  pickAndRememberJimSurprise,
  pickJimSurprise,
  readDailySurpriseAftermath,
  saveDailySurpriseAftermath,
} from '#/domain/jim-surprises.ts';

function localDate(year: number, month: number, day: number, hour = 12, minute = 0, second = 0) {
  return new Date(year, month - 1, day, hour, minute, second, 0);
}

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

  it('maps every surprise ID to a distinct modal reaction and a distinct Home aftermath', () => {
    const reactionKinds = new Set<string>();
    const aftermathSignatures = new Set<string>();

    for (const surprise of JIM_SURPRISES) {
      const reaction = getJimSurpriseReaction(surprise.id);
      expect(reaction).toBe(JIM_SURPRISE_REACTIONS[surprise.id]);
      expect(reaction.durationMs).toBeGreaterThan(0);
      expect(reaction.reducedMotionDurationMs).toBeGreaterThanOrEqual(0);
      expect(reactionKinds.has(reaction.kind)).toBe(false);
      reactionKinds.add(reaction.kind);

      const aftermath = getJimHomeAftermath(surprise.id);
      expect(aftermath).toBe(JIM_HOME_AFTERMATHS[surprise.id]);
      expect(JIM_SPRITES[aftermath.pose]).toBeDefined();

      // Prop-based aftermaths keep Jim in `stretch` (pettable); pose-based ones have no prop.
      if (aftermath.prop) {
        expect(aftermath.pose).toBe('stretch');
      } else {
        expect(aftermath.pose).not.toBe('stretch');
      }

      const signature = `${aftermath.pose}:${aftermath.prop ?? ''}`;
      expect(aftermathSignatures.has(signature)).toBe(false);
      aftermathSignatures.add(signature);
    }

    expect(reactionKinds.size).toBe(JIM_SURPRISES.length);
    expect(aftermathSignatures.size).toBe(JIM_SURPRISES.length);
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

  describe('daily surprise aftermath store', () => {
    it('persists an accepted aftermath for the rest of the local calendar day and clears after 12:00 AM', () => {
      const lateEvening = localDate(2026, 12, 26, 23, 59, 59);
      const saved = saveDailySurpriseAftermath('surprise-gift', 'workout-1', lateEvening);
      expect(saved).toEqual({
        surpriseId: 'surprise-gift',
        workoutId: 'workout-1',
        date: '2026-12-26',
      });

      expect(readDailySurpriseAftermath(lateEvening)).toEqual(saved);

      // Crossing 12:00 AM local time expires and removes the stored aftermath.
      const midnight = localDate(2026, 12, 27, 0, 0, 0);
      expect(readDailySurpriseAftermath(midnight)).toBeNull();
      expect(window.localStorage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY)).toBeNull();
    });

    it('replaces the first aftermath when a second workout finishes on the same day', () => {
      const morning = localDate(2026, 12, 26, 8, 30);
      const evening = localDate(2026, 12, 26, 18, 45);

      saveDailySurpriseAftermath('surprise-gift', 'workout-1', morning);
      saveDailySurpriseAftermath('surprise-loaf', 'workout-2', evening);

      expect(readDailySurpriseAftermath(evening)).toEqual({
        surpriseId: 'surprise-loaf',
        workoutId: 'workout-2',
        date: '2026-12-26',
      });
    });

    it('clears the aftermath when its linked workout is deleted, but keeps it if another workout is deleted', () => {
      const now = localDate(2026, 12, 26, 14, 0);
      saveDailySurpriseAftermath('surprise-sploot', 'workout-today', now);

      // Deleting an unrelated workout must not clear today's aftermath.
      clearDailySurpriseAftermath('workout-last-week');
      expect(readDailySurpriseAftermath(now)?.workoutId).toBe('workout-today');

      // Deleting the linked workout clears it.
      clearDailySurpriseAftermath('workout-today');
      expect(readDailySurpriseAftermath(now)).toBeNull();
    });

    it('ignores and cleans up malformed or unknown stored payloads', () => {
      const now = localDate(2026, 12, 26, 14, 0);

      window.localStorage.setItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY, '{not-json');
      expect(readDailySurpriseAftermath(now)).toBeNull();
      expect(window.localStorage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY)).toBeNull();

      window.localStorage.setItem(
        DAILY_SURPRISE_AFTERMATH_STORAGE_KEY,
        JSON.stringify({ surpriseId: 'unknown-pose', workoutId: 'w1', date: '2026-12-26' }),
      );
      expect(readDailySurpriseAftermath(now)).toBeNull();
      expect(window.localStorage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY)).toBeNull();
    });
  });
});
