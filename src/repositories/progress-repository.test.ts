import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { HitTheJimDB } from '#/db/schema.ts';
import type { Block, CustomExercise, Unit, Workout, WorkoutSet } from '#/domain/types.ts';

import { createProgressRepository, type ProgressRepository } from './progress-repository.ts';

const SQUAT = 'builtin:barbell-back-squat';
const BENCH = 'builtin:barbell-bench-press';
let counter = 0;
let db: HitTheJimDB;
let repo: ProgressRepository;

beforeEach(() => {
  counter += 1;
  db = new HitTheJimDB(`hit-the-jim-progress-test-${counter}`);
  repo = createProgressRepository(db);
});

afterEach(async () => {
  db.close();
  await db.delete();
});

function meta(id: string, deletedAt: number | null = null) {
  return { id, createdAt: 1, updatedAt: 1, deletedAt };
}

async function workout(
  id: string,
  date: string,
  finishedAt: number | null,
  unit: Unit = 'kg',
  deletedAt: number | null = null,
) {
  await db.workouts.add({ ...meta(id, deletedAt), date, finishedAt, unit } satisfies Workout);
}

async function block(
  id: string,
  workoutId: string,
  exerciseId: string,
  orderKey: string,
  deletedAt: number | null = null,
) {
  await db.blocks.add({
    ...meta(id, deletedAt),
    workoutId,
    exerciseId,
    orderKey,
  } satisfies Block);
}

async function set(
  id: string,
  blockId: string,
  weight: number,
  reps: number,
  orderKey: string,
  deletedAt: number | null = null,
) {
  await db.sets.add({
    ...meta(id, deletedAt),
    blockId,
    weight,
    reps,
    orderKey,
  } satisfies WorkoutSet);
}

describe('ProgressRepository', () => {
  it('aggregates multiple Workouts and orders Exercises by their most recent Workout', async () => {
    await workout('w1', '2026-01-01', 100);
    await workout('w2', '2026-01-02', 200);
    await workout('w3', '2026-01-03', 300);
    await block('b1', 'w1', SQUAT, 'a');
    await block('b2', 'w2', SQUAT, 'a');
    await block('b3', 'w3', BENCH, 'a');
    await set('s1', 'b1', 80, 5, 'a');
    await set('s2', 'b2', 90, 5, 'a');
    await set('s3', 'b3', 60, 8, 'a');

    const list = await repo.listExerciseProgress();
    expect(list.map((item) => item.exerciseId)).toEqual([BENCH, SQUAT]);
    expect(list[1]!.pointsByUnit.kg.map((point) => point.bestSet.weight)).toEqual([80, 90]);
  });

  it('combines multiple Blocks of one Exercise while preserving Block and Set order', async () => {
    await workout('w1', '2026-01-01', 100);
    await block('late', 'w1', SQUAT, 'z');
    await block('early', 'w1', SQUAT, 'a');
    await set('s2', 'early', 80, 6, 'z');
    await set('s1', 'early', 80, 5, 'a');
    await set('s3', 'late', 90, 3, 'a');

    const point = (await repo.getExerciseProgress(SQUAT))!.pointsByUnit.kg[0]!;
    expect(point.blocks.map((item) => item.block.id)).toEqual(['early', 'late']);
    expect(point.blocks[0]!.sets.map((item) => item.id)).toEqual(['s1', 's2']);
    expect(point.bestSet.id).toBe('s3');
  });

  it('breaks equal-weight best-Set ties with the greater rep count', async () => {
    await workout('w1', '2026-01-01', 100);
    await block('b1', 'w1', SQUAT, 'a');
    await set('lighter', 'b1', 99, 20, 'a');
    await set('fewer', 'b1', 100, 4, 'b');
    await set('winner', 'b1', 100, 6, 'c');
    expect((await repo.getExerciseProgress(SQUAT))!.latestPoint.bestSet.id).toBe('winner');
  });

  it('separates kg and lb and defaults to the most recent applicable Workout Unit', async () => {
    await workout('kg-old', '2026-01-01', 100, 'kg');
    await workout('lb-new', '2026-01-02', 200, 'lb');
    await block('bk', 'kg-old', SQUAT, 'a');
    await block('bl', 'lb-new', SQUAT, 'a');
    await set('sk', 'bk', 100, 5, 'a');
    await set('sl', 'bl', 225, 5, 'a');

    const progress = (await repo.getExerciseProgress(SQUAT))!;
    expect(progress.defaultUnit).toBe('lb');
    expect(progress.units).toEqual(['kg', 'lb']);
    expect(progress.pointsByUnit.kg.map((point) => point.bestSet.weight)).toEqual([100]);
    expect(progress.pointsByUnit.lb.map((point) => point.bestSet.weight)).toEqual([225]);
  });

  it('orders same-date Workouts using finishedAt', async () => {
    await workout('later', '2026-01-01', 200);
    await workout('earlier', '2026-01-01', 100);
    await block('b1', 'later', SQUAT, 'a');
    await block('b2', 'earlier', SQUAT, 'a');
    await set('s1', 'b1', 90, 5, 'a');
    await set('s2', 'b2', 80, 5, 'a');
    expect(
      (await repo.getExerciseProgress(SQUAT))!.pointsByUnit.kg.map((point) => point.workout.id),
    ).toEqual(['earlier', 'later']);
  });

  it('excludes tombstoned Workouts, Blocks, and Sets', async () => {
    await workout('kept', '2026-01-01', 100);
    await workout('deleted-workout', '2026-01-02', 200, 'kg', 9);
    await block('kept-block', 'kept', SQUAT, 'a');
    await block('deleted-block', 'kept', BENCH, 'b', 9);
    await block('deleted-workout-block', 'deleted-workout', BENCH, 'a');
    await set('kept-set', 'kept-block', 80, 5, 'a');
    await set('deleted-set', 'kept-block', 200, 5, 'b', 9);
    await set('deleted-block-set', 'deleted-block', 100, 5, 'a');
    await set('deleted-workout-set', 'deleted-workout-block', 100, 5, 'a');

    const list = await repo.listExerciseProgress();
    expect(list.map((item) => item.exerciseId)).toEqual([SQUAT]);
    expect(list[0]!.latestPoint.bestSet.id).toBe('kept-set');
  });

  it('excludes unfinished Workouts, empty Blocks, and invalid Sets', async () => {
    await workout('finished', '2026-01-01', 100);
    await workout('active', '2026-01-02', null);
    await block('empty', 'finished', BENCH, 'a');
    await block('invalid', 'finished', BENCH, 'b');
    await block('active-block', 'active', SQUAT, 'a');
    await set('bad', 'invalid', 0, 5, 'a');
    await set('active-set', 'active-block', 80, 5, 'a');
    expect(await repo.listExerciseProgress()).toEqual([]);
  });

  it('resolves archived Custom Exercise names', async () => {
    const custom: CustomExercise = {
      ...meta('custom:archived', 9),
      name: 'Archived Press',
      category: 'shoulders',
    };
    await db.exercises.add(custom);
    await workout('w1', '2026-01-01', 100);
    await block('b1', 'w1', custom.id, 'a');
    await set('s1', 'b1', 40, 8, 'a');
    expect((await repo.getExerciseProgress(custom.id))!.exercise?.name).toBe('Archived Press');
  });

  it('returns a one-point series and no result for an Exercise with no history', async () => {
    await workout('w1', '2026-01-01', 100);
    await block('b1', 'w1', SQUAT, 'a');
    await set('s1', 'b1', 80, 5, 'a');
    expect((await repo.getExerciseProgress(SQUAT))!.pointsByUnit.kg).toHaveLength(1);
    expect(await repo.getExerciseProgress(BENCH)).toBeUndefined();
  });

  it('ranks popular Exercises by distinct applicable Workouts, then recency, and limits results', async () => {
    await workout('w1', '2026-01-01', 100);
    await workout('w2', '2026-01-02', 200);
    await block('squat-1a', 'w1', SQUAT, 'a');
    await block('squat-1b', 'w1', SQUAT, 'b');
    await block('squat-2', 'w2', SQUAT, 'a');
    await block('bench-2', 'w2', BENCH, 'b');
    await set('s1', 'squat-1a', 80, 5, 'a');
    await set('s2', 'squat-1b', 85, 5, 'a');
    await set('s3', 'squat-2', 90, 5, 'a');
    await set('s4', 'bench-2', 60, 8, 'a');

    const popular = await repo.listPopularExerciseProgress(1);
    expect(popular.map((item) => item.exerciseId)).toEqual([SQUAT]);
    expect(popular[0]!.pointsByUnit.kg).toHaveLength(2);
  });
});
