import { useEffect, useRef, useState } from 'react';

import {
  DEFAULT_IDLE_SUBTITLE,
  getDefaultHomeSubtitle,
  type HomeSubtitleResult,
  type LatestFinishedWorkoutInfo,
  selectHomeSubtitle,
} from '#/domain/jim-thoughts.ts';

export interface HomeSubtitleData {
  readonly activeWorkoutId: string | null;
  readonly latestFinished: LatestFinishedWorkoutInfo | null;
}

export interface UseHomeSubtitleOptions {
  readonly getNow?: () => Date;
  readonly rng?: () => number;
}

interface HomeSubtitleSelection {
  readonly activeWorkoutId: string | null;
  readonly result: HomeSubtitleResult;
}

const defaultGetNow = () => new Date();

/**
 * Picks the Home subtitle line (and its matched context) once per Home visit after
 * the relevant data loads, and keeps both stable across petting, live-query updates,
 * and re-renders unless the active Workout itself changes.
 */
export function useHomeSubtitle(
  data: HomeSubtitleData | 'loading',
  options?: UseHomeSubtitleOptions,
): HomeSubtitleResult {
  const getNow = options?.getNow ?? defaultGetNow;
  const rng = options?.rng ?? Math.random;
  const getNowRef = useRef(getNow);
  const rngRef = useRef(rng);
  getNowRef.current = getNow;
  rngRef.current = rng;

  const [selection, setSelection] = useState<HomeSubtitleSelection | null>(() => {
    if (data === 'loading') return null;
    return {
      activeWorkoutId: data.activeWorkoutId,
      result: selectHomeSubtitle(
        {
          hasActiveWorkout: data.activeWorkoutId !== null,
          latestFinished: data.latestFinished,
          now: getNow(),
        },
        rng,
      ),
    };
  });

  const isLoaded = data !== 'loading';
  const activeWorkoutId = isLoaded ? data.activeWorkoutId : null;
  const latestFinished = isLoaded ? data.latestFinished : null;

  useEffect(() => {
    if (!isLoaded) return;
    setSelection((current) => {
      if (current !== null && current.activeWorkoutId === activeWorkoutId) {
        return current;
      }
      return {
        activeWorkoutId,
        result: selectHomeSubtitle(
          {
            hasActiveWorkout: activeWorkoutId !== null,
            latestFinished,
            now: getNowRef.current(),
          },
          rngRef.current,
        ),
      };
    });
  }, [isLoaded, activeWorkoutId, latestFinished]);

  if (!isLoaded) {
    return { text: DEFAULT_IDLE_SUBTITLE, context: 'default' };
  }

  if (selection !== null && selection.activeWorkoutId === activeWorkoutId) {
    return selection.result;
  }

  return {
    text: getDefaultHomeSubtitle(activeWorkoutId !== null),
    context: 'default',
  };
}
