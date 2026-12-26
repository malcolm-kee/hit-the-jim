import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { HitTheJimDB } from '#/db/schema.ts';
import type { Workout } from '#/domain/types.ts';

import { createExerciseRepository } from './exercise-repository.ts';
import {
  createWorkoutRepository,
  InProgressWorkoutExistsError,
  type WorkoutRepository,
} from './workout-repository.ts';

// Two distinct built-in ids, used opaquely as Block targets (order-independent).
const SQUAT = 'builtin:barbell-back-squat';
const BENCH = 'builtin:barbell-bench-press';

let dbCounter = 0;
let dbName: string;
let db: HitTheJimDB;
let repo: WorkoutRepository;

beforeEach(() => {
  // A fresh, uniquely-named IndexedDB per test for full isolation.
  dbCounter += 1;
  dbName = `hit-the-jim-test-${dbCounter}`;
  db = new HitTheJimDB(dbName);
  repo = createWorkoutRepository(db);
});

afterEach(async () => {
  db.close();
  await db.delete();
});

/** UUID v7 has the version nibble '7' at index 14 of the canonical string. */
function expectUuidV7(id: string): void {
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
}

function expectSyncMeta(record: {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}): void {
  expectUuidV7(record.id);
  expect(record.createdAt).toBeGreaterThan(0);
  expect(record.updatedAt).toBeGreaterThanOrEqual(record.createdAt);
  expect(record.deletedAt).toBeNull();
}

describe('WorkoutRepository', () => {
  it('runs the full create → log → finish → resume path', async () => {
    // Start: a Workout with finishedAt null, unit stamped from the resolver, sync fields set.
    const workout = await repo.startWorkout();
    expectSyncMeta(workout);
    expect(workout.finishedAt).toBeNull();
    expect(workout.unit).toBe('kg');
    expect(workout.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((await repo.getActiveWorkout())?.id).toBe(workout.id);

    // Add a Block — references one Exercise and starts with zero Sets.
    const block = await repo.addBlock(workout.id, SQUAT);
    expectSyncMeta(block);
    expect(block.exerciseId).toBe(SQUAT);
    expect(block.doneAt).toBeNull();
    let view = await repo.getWorkoutView(workout.id);
    expect(view?.blocks).toHaveLength(1);
    expect(view?.blocks[0]?.exercise?.name).toBe('Barbell Back Squat');
    expect(view?.blocks[0]?.sets).toHaveLength(0);
    expect(view?.blocks[0]?.done).toBe(false);

    // Log two Sets.
    await repo.addSet(block.id, { weight: 100, reps: 5 });
    await repo.addSet(block.id, { weight: 100, reps: 5 });
    view = await repo.getWorkoutView(workout.id);
    expect(view?.blocks[0]?.sets).toHaveLength(2);
    expect(view?.blocks[0]?.sets.map((s) => `${s.weight}x${s.reps}`)).toEqual(['100x5', '100x5']);

    // Finish: finishedAt stamped, and no longer the resume target.
    await repo.finishWorkout(workout.id);
    const finished = await repo.getWorkoutView(workout.id);
    expect(finished?.workout.finishedAt).toBeGreaterThan(0);
    expect(finished?.blocks[0]?.done).toBe(true);
    expect(finished?.blocks[0]?.block.doneAt).toBeGreaterThan(0);
    expect(await repo.getActiveWorkout()).toBeUndefined();
  });

  it('resumes the in-progress workout with data intact after a reload', async () => {
    const workout = await repo.startWorkout();
    const block = await repo.addBlock(workout.id, SQUAT);
    await repo.addSet(block.id, { weight: 80, reps: 8 });

    // Simulate a reload: a brand-new repo + Dexie handle over the same database.
    const reloadedDb = new HitTheJimDB(dbName);
    const reloaded = createWorkoutRepository(reloadedDb);
    try {
      expect((await reloaded.getActiveWorkout())?.id).toBe(workout.id);
      const view = await reloaded.getWorkoutView(workout.id);
      expect(view?.blocks).toHaveLength(1);
      expect(view?.blocks[0]?.sets).toHaveLength(1);
      expect(view?.blocks[0]?.sets[0]?.weight).toBe(80);
      expect(view?.blocks[0]?.sets[0]?.reps).toBe(8);
    } finally {
      reloadedDb.close();
    }
  });

  it('allows at most one in-progress workout at a time', async () => {
    const first = await repo.startWorkout();
    await expect(repo.startWorkout()).rejects.toBeInstanceOf(InProgressWorkoutExistsError);

    // Finishing the first frees the slot for a new one.
    await repo.finishWorkout(first.id);
    const second = await repo.startWorkout();
    expect(second.id).not.toBe(first.id);
    expect((await repo.getActiveWorkout())?.id).toBe(second.id);
  });

  it('orders blocks and sets by fractional orderKey', async () => {
    const workout = await repo.startWorkout();
    const squat = await repo.addBlock(workout.id, SQUAT);
    const bench = await repo.addBlock(workout.id, BENCH);
    expect(squat.orderKey < bench.orderKey).toBe(true);

    const s1 = await repo.addSet(squat.id, { weight: 60, reps: 10 });
    const s2 = await repo.addSet(squat.id, { weight: 65, reps: 8 });
    const s3 = await repo.addSet(squat.id, { weight: 70, reps: 6 });
    expect(s1.orderKey < s2.orderKey).toBe(true);
    expect(s2.orderKey < s3.orderKey).toBe(true);

    const view = await repo.getWorkoutView(workout.id);
    expect(view?.blocks.map((b) => b.block.id)).toEqual([squat.id, bench.id]);
    expect(view?.blocks[0]?.sets.map((s) => s.id)).toEqual([s1.id, s2.id, s3.id]);
  });

  it('rejects invalid sets (weight and reps must be positive; reps integer)', async () => {
    const workout = await repo.startWorkout();
    const block = await repo.addBlock(workout.id, SQUAT);

    await expect(repo.addSet(block.id, { weight: 0, reps: 5 })).rejects.toThrow();
    await expect(repo.addSet(block.id, { weight: -10, reps: 5 })).rejects.toThrow();
    await expect(repo.addSet(block.id, { weight: 100, reps: 0 })).rejects.toThrow();
    await expect(repo.addSet(block.id, { weight: 100, reps: 5.5 })).rejects.toThrow();

    // Nothing was persisted by the rejected calls.
    const view = await repo.getWorkoutView(workout.id);
    expect(view?.blocks[0]?.sets).toHaveLength(0);
  });

  describe('history', () => {
    /** Start → log blocks/sets → finish, returning the finished Workout's id. */
    async function loggedWorkout(blocks: { exercise: string; sets: number }[]): Promise<string> {
      const workout = await repo.startWorkout();
      for (const b of blocks) {
        const block = await repo.addBlock(workout.id, b.exercise);
        for (let i = 0; i < b.sets; i += 1) {
          await repo.addSet(block.id, { weight: 100, reps: 5 });
        }
      }
      await repo.finishWorkout(workout.id);
      return workout.id;
    }

    it('lists finished workouts newest-finished-first with block/set counts', async () => {
      const first = await loggedWorkout([{ exercise: SQUAT, sets: 2 }]);
      const second = await loggedWorkout([
        { exercise: SQUAT, sets: 3 },
        { exercise: BENCH, sets: 1 },
      ]);

      const list = await repo.listFinishedWorkouts();
      // Most recently finished first.
      expect(list.map((s) => s.workout.id)).toEqual([second, first]);
      // Block count counts Blocks (not distinct Exercises); set count sums all Sets.
      expect(list[0]).toMatchObject({ blockCount: 2, setCount: 4 });
      expect(list[1]).toMatchObject({ blockCount: 1, setCount: 2 });
    });

    it('excludes the in-progress workout from history', async () => {
      const finished = await loggedWorkout([{ exercise: SQUAT, sets: 1 }]);
      // A second, still-in-progress workout (finishedAt === null).
      const active = await repo.startWorkout();

      const list = await repo.listFinishedWorkouts();
      expect(list.map((s) => s.workout.id)).toEqual([finished]);
      expect(list.map((s) => s.workout.id)).not.toContain(active.id);
    });

    it('excludes tombstoned workouts from history', async () => {
      const kept = await loggedWorkout([{ exercise: SQUAT, sets: 1 }]);
      const deleted = await loggedWorkout([{ exercise: BENCH, sets: 1 }]);

      // Tombstone directly; the read filter must honour it.
      await db.workouts.update(deleted, { deletedAt: Date.now() });

      const list = await repo.listFinishedWorkouts();
      expect(list.map((s) => s.workout.id)).toEqual([kept]);
    });

    it('reads a finished workout in detail with blocks and ordered sets', async () => {
      const id = await loggedWorkout([
        { exercise: SQUAT, sets: 2 },
        { exercise: BENCH, sets: 1 },
      ]);

      const view = await repo.getWorkoutView(id);
      expect(view?.workout.finishedAt).toBeGreaterThan(0);
      expect(view?.blocks.map((b) => b.exercise?.name)).toEqual([
        'Barbell Back Squat',
        'Barbell Bench Press',
      ]);
      expect(view?.blocks[0]?.sets.map((s) => `${s.weight}x${s.reps}`)).toEqual(['100x5', '100x5']);
    });

    it('derives each Exercise last-selected time from live Blocks', async () => {
      const first = await repo.startWorkout();
      const squatOld = await repo.addBlock(first.id, SQUAT);
      await repo.finishWorkout(first.id);
      await db.blocks.update(squatOld.id, { createdAt: 100 });

      const second = await repo.startWorkout();
      const bench = await repo.addBlock(second.id, BENCH);
      const squatNew = await repo.addBlock(second.id, SQUAT);
      await db.blocks.update(bench.id, { createdAt: 200 });
      await db.blocks.update(squatNew.id, { createdAt: 300 });

      const lastSelectedAt = await repo.getExerciseLastSelectedAt();
      expect(lastSelectedAt.get(SQUAT)).toBe(300);
      expect(lastSelectedAt.get(BENCH)).toBe(200);
    });

    it('ignores tombstoned Workouts and Blocks when deriving last-selected times', async () => {
      const kept = await repo.startWorkout();
      const keptBlock = await repo.addBlock(kept.id, SQUAT);
      await db.blocks.update(keptBlock.id, { createdAt: 100 });
      await repo.finishWorkout(kept.id);

      const deletedWorkout = await repo.startWorkout();
      const deletedWorkoutBlock = await repo.addBlock(deletedWorkout.id, BENCH);
      await db.blocks.update(deletedWorkoutBlock.id, { createdAt: 300 });
      await repo.deleteWorkout(deletedWorkout.id);

      const blockDeleted = await repo.startWorkout();
      const deletedBlock = await repo.addBlock(blockDeleted.id, BENCH);
      await db.blocks.update(deletedBlock.id, { createdAt: 400 });
      await repo.removeBlock(deletedBlock.id);

      const lastSelectedAt = await repo.getExerciseLastSelectedAt();
      expect(lastSelectedAt.get(SQUAT)).toBe(100);
      expect(lastSelectedAt.has(BENCH)).toBe(false);
    });

    it('does not read a tombstoned workout in detail', async () => {
      const id = await loggedWorkout([{ exercise: SQUAT, sets: 1 }]);
      await db.workouts.update(id, { deletedAt: Date.now() });

      expect(await repo.getWorkoutView(id)).toBeUndefined();
    });
  });

  describe('latest finished workout', () => {
    it('returns undefined when there are no finished workouts (first-time or only active)', async () => {
      expect(await repo.getLatestFinishedWorkout()).toBeUndefined();

      await repo.startWorkout();
      expect(await repo.getLatestFinishedWorkout()).toBeUndefined();
    });

    it('returns the most recently finished non-tombstoned workout and its live block categories', async () => {
      const older = await repo.startWorkout();
      await repo.addBlock(older.id, BENCH);
      await repo.finishWorkout(older.id);
      await db.workouts.update(older.id, { finishedAt: 1000 });

      const latest = await repo.startWorkout();
      await repo.addBlock(latest.id, SQUAT);
      const removedBlock = await repo.addBlock(latest.id, BENCH);
      await repo.removeBlock(removedBlock.id);
      await repo.finishWorkout(latest.id);
      await db.workouts.update(latest.id, { finishedAt: 2000 });

      const deleted = await repo.startWorkout();
      await repo.addBlock(deleted.id, BENCH);
      await repo.finishWorkout(deleted.id);
      await db.workouts.update(deleted.id, { finishedAt: 3000 });
      await repo.deleteWorkout(deleted.id);

      // In-progress workout must not shadow the latest finished workout.
      await repo.startWorkout();

      const result = await repo.getLatestFinishedWorkout();
      expect(result?.workout.id).toBe(latest.id);
      expect(result?.finishedAt).toBe(2000);
      expect(result?.categories).toEqual(['legs']);
    });

    it('resolves custom exercise categories and omits unknown or uncategorized exercises', async () => {
      const exerciseRepo = createExerciseRepository(db);
      const customUncategorized = await exerciseRepo.createCustomExercise({ name: 'Sled Push' });
      const customLegs = await exerciseRepo.createCustomExercise({
        name: 'Belt Squat',
        category: 'legs',
      });

      const first = await repo.startWorkout();
      await repo.addBlock(first.id, customUncategorized.id);
      await repo.addBlock(first.id, 'missing:exercise-id');
      await repo.finishWorkout(first.id);
      await db.workouts.update(first.id, { finishedAt: 1000 });

      expect((await repo.getLatestFinishedWorkout())?.categories).toEqual([]);

      const second = await repo.startWorkout();
      await repo.addBlock(second.id, customLegs.id);
      await repo.finishWorkout(second.id);
      await db.workouts.update(second.id, { finishedAt: 2000 });
      await exerciseRepo.archiveCustomExercise(customLegs.id);

      expect((await repo.getLatestFinishedWorkout())?.categories).toEqual(['legs']);
    });
  });

  describe('training activity', () => {
    it('counts by Workout.date and excludes unfinished and tombstoned Workouts', async () => {
      const base: Omit<Workout, 'id' | 'date' | 'finishedAt' | 'deletedAt'> = {
        unit: 'kg',
        createdAt: 1,
        updatedAt: 1,
      };
      await db.workouts.bulkAdd([
        {
          ...base,
          id: 'current-finished',
          date: '2026-08-10',
          // Deliberately unrelated to the Workout date: it must not assign the week.
          finishedAt: Date.UTC(2020, 0, 1),
          deletedAt: null,
        },
        {
          ...base,
          id: 'previous-finished',
          date: '2026-08-03',
          finishedAt: Date.UTC(2030, 0, 1),
          deletedAt: null,
        },
        {
          ...base,
          id: 'current-tombstoned',
          date: '2026-08-11',
          finishedAt: 1,
          deletedAt: 2,
        },
        {
          ...base,
          id: 'current-unfinished',
          date: '2026-08-12',
          finishedAt: null,
          deletedAt: null,
        },
      ]);

      const activity = await repo.getTrainingActivity('2026-08-12');

      expect(activity.weeks).toHaveLength(8);
      expect(activity.weeks.at(-2)?.workoutCount).toBe(1);
      expect(activity.weeks.at(-1)).toMatchObject({
        weekStart: '2026-08-10',
        workoutCount: 1,
        isCurrent: true,
      });
      expect(activity.currentWeekCount).toBe(1);
      expect(activity.lastFourWeeksCount).toBe(2);
    });
  });

  describe('edit & delete', () => {
    /** A finished Workout with one Block and `n` Sets, returning its id and the Block. */
    async function finishedWithSets(n: number) {
      const workout = await repo.startWorkout();
      const block = await repo.addBlock(workout.id, SQUAT);
      for (let i = 0; i < n; i += 1) await repo.addSet(block.id, { weight: 50 + i, reps: 5 });
      await repo.finishWorkout(workout.id);
      return { workoutId: workout.id, blockId: block.id };
    }

    it('edits an existing Set’s weight/reps and persists them', async () => {
      const { workoutId, blockId } = await finishedWithSets(1);
      const set = (await repo.getWorkoutView(workoutId))!.blocks[0]!.sets[0]!;

      await repo.updateSet(set.id, { weight: 142.5, reps: 3 });

      const updated = (await repo.getWorkoutView(workoutId))!.blocks[0]!.sets[0]!;
      expect(updated.id).toBe(set.id);
      expect(updated).toMatchObject({ weight: 142.5, reps: 3, blockId });
    });

    it('rejects an invalid Set edit and leaves the Set unchanged', async () => {
      const { workoutId } = await finishedWithSets(1);
      const set = (await repo.getWorkoutView(workoutId))!.blocks[0]!.sets[0]!;

      await expect(repo.updateSet(set.id, { weight: 0, reps: 5 })).rejects.toThrow();
      await expect(repo.updateSet(set.id, { weight: 100, reps: 5.5 })).rejects.toThrow();

      const after = (await repo.getWorkoutView(workoutId))!.blocks[0]!.sets[0]!;
      expect(after).toMatchObject({ weight: set.weight, reps: set.reps });
    });

    it('adds and removes Blocks and Sets on an already-finished Workout', async () => {
      const { workoutId, blockId } = await finishedWithSets(2);

      // Add: a Block and a Set both attach to a finished Workout.
      const bench = await repo.addBlock(workoutId, BENCH);
      expect(bench.doneAt).toBeGreaterThan(0);
      await repo.addSet(blockId, { weight: 60, reps: 8 });
      let view = await repo.getWorkoutView(workoutId);
      expect(view?.blocks).toHaveLength(2);
      expect(view?.blocks[0]?.sets).toHaveLength(3);
      expect(view?.blocks.every((b) => b.done)).toBe(true);

      // Remove a Set (tombstoned, not gone): it leaves the view, the row is retained.
      const dropped = view!.blocks[0]!.sets[0]!;
      await repo.removeSet(dropped.id);
      view = await repo.getWorkoutView(workoutId);
      expect(view?.blocks[0]?.sets.map((s) => s.id)).not.toContain(dropped.id);
      expect(view?.blocks[0]?.sets).toHaveLength(2);
      expect((await db.sets.get(dropped.id))?.deletedAt).toBeGreaterThan(0);

      // Remove the (empty) Block we added.
      await repo.removeBlock(bench.id);
      view = await repo.getWorkoutView(workoutId);
      expect(view?.blocks.map((b) => b.block.id)).toEqual([blockId]);
    });

    it('cascade-tombstones a removed Block’s Sets', async () => {
      const { workoutId, blockId } = await finishedWithSets(3);
      const setIds = (await repo.getWorkoutView(workoutId))!.blocks[0]!.sets.map((s) => s.id);

      await repo.removeBlock(blockId);

      expect((await db.blocks.get(blockId))?.deletedAt).toBeGreaterThan(0);
      for (const id of setIds) {
        expect((await db.sets.get(id))?.deletedAt).toBeGreaterThan(0);
      }
    });

    it('marks an in-progress Block as done without finishing the Workout', async () => {
      const workout = await repo.startWorkout();
      const block = await repo.addBlock(workout.id, SQUAT);

      await repo.markBlockDone(block.id);

      const view = await repo.getWorkoutView(workout.id);
      expect(view?.workout.finishedAt).toBeNull();
      expect(view?.blocks[0]?.done).toBe(true);
      expect(view?.blocks[0]?.block.doneAt).toBeGreaterThan(0);
      expect((await repo.getActiveWorkout())?.id).toBe(workout.id);
    });

    it('treats legacy Blocks in finished Workouts as done even without doneAt', async () => {
      const { workoutId, blockId } = await finishedWithSets(1);
      await db.blocks.update(blockId, { doneAt: undefined });

      const view = await repo.getWorkoutView(workoutId);
      expect(view?.workout.finishedAt).toBeGreaterThan(0);
      expect(view?.blocks[0]?.block.doneAt).toBeUndefined();
      expect(view?.blocks[0]?.done).toBe(true);
    });

    it('reorders Blocks via fractional orderKey, mutating only the moved row', async () => {
      const workout = await repo.startWorkout();
      const a = await repo.addBlock(workout.id, SQUAT);
      const b = await repo.addBlock(workout.id, BENCH);
      const c = await repo.addBlock(workout.id, SQUAT);
      await repo.finishWorkout(workout.id);

      // Move the last block up one slot: [a, b, c] → [a, c, b].
      await repo.moveBlock(c.id, 'up');
      let order = (await repo.getWorkoutView(workout.id))!.blocks.map((bl) => bl.block.id);
      expect(order).toEqual([a.id, c.id, b.id]);

      // Only c's orderKey changed; a and b are byte-for-byte untouched (no renumbering).
      expect((await db.blocks.get(a.id))?.orderKey).toBe(a.orderKey);
      expect((await db.blocks.get(b.id))?.orderKey).toBe(b.orderKey);
      expect((await db.blocks.get(c.id))?.orderKey).not.toBe(c.orderKey);

      // Move the first block down to the bottom: [a, c, b] → [c, a, b]? No — a down → [c, a, b].
      await repo.moveBlock(a.id, 'down');
      order = (await repo.getWorkoutView(workout.id))!.blocks.map((bl) => bl.block.id);
      expect(order).toEqual([c.id, a.id, b.id]);
    });

    it('treats a move past the end as a no-op', async () => {
      const workout = await repo.startWorkout();
      const a = await repo.addBlock(workout.id, SQUAT);
      const b = await repo.addBlock(workout.id, BENCH);

      await repo.moveBlock(a.id, 'up'); // already first
      await repo.moveBlock(b.id, 'down'); // already last

      expect((await db.blocks.get(a.id))?.orderKey).toBe(a.orderKey);
      expect((await db.blocks.get(b.id))?.orderKey).toBe(b.orderKey);
      expect((await repo.getWorkoutView(workout.id))!.blocks.map((bl) => bl.block.id)).toEqual([
        a.id,
        b.id,
      ]);
    });

    it('reorders Sets within a Block, mutating only the moved row', async () => {
      const workout = await repo.startWorkout();
      const block = await repo.addBlock(workout.id, SQUAT);
      const s1 = await repo.addSet(block.id, { weight: 60, reps: 10 });
      const s2 = await repo.addSet(block.id, { weight: 65, reps: 8 });
      const s3 = await repo.addSet(block.id, { weight: 70, reps: 6 });

      await repo.moveSet(s1.id, 'down'); // [s1, s2, s3] → [s2, s1, s3]

      const order = (await repo.getWorkoutView(workout.id))!.blocks[0]!.sets.map((s) => s.id);
      expect(order).toEqual([s2.id, s1.id, s3.id]);
      expect((await db.sets.get(s2.id))?.orderKey).toBe(s2.orderKey);
      expect((await db.sets.get(s3.id))?.orderKey).toBe(s3.orderKey);
    });

    it('edits the note and date, allowing a backdate', async () => {
      const { workoutId } = await finishedWithSets(1);

      await repo.updateWorkoutNote(workoutId, 'felt strong');
      await repo.updateWorkoutDate(workoutId, '2020-01-15');

      const view = await repo.getWorkoutView(workoutId);
      expect(view?.workout.note).toBe('felt strong');
      expect(view?.workout.date).toBe('2020-01-15');
    });

    it('soft-deletes a Workout: gone from history and detail, row retained', async () => {
      const { workoutId } = await finishedWithSets(1);
      expect((await repo.listFinishedWorkouts()).map((s) => s.workout.id)).toContain(workoutId);

      await repo.deleteWorkout(workoutId);

      expect((await repo.listFinishedWorkouts()).map((s) => s.workout.id)).not.toContain(workoutId);
      expect(await repo.getWorkoutView(workoutId)).toBeUndefined();
      // Tombstoned, not removed (ADR 0001): the row is still there for a future sync.
      expect((await db.workouts.get(workoutId))?.deletedAt).toBeGreaterThan(0);
    });

    it('refreshes updatedAt on every mutation', async () => {
      const { workoutId, blockId } = await finishedWithSets(1);
      const set = (await repo.getWorkoutView(workoutId))!.blocks[0]!.sets[0]!;

      // Backdate updatedAt on each row, then assert the mutation stamps a fresh one.
      const stale = 1;
      await db.sets.update(set.id, { updatedAt: stale });
      await repo.updateSet(set.id, { weight: 99, reps: 4 });
      expect((await db.sets.get(set.id))!.updatedAt).toBeGreaterThan(stale);

      await db.workouts.update(workoutId, { updatedAt: stale });
      await repo.updateWorkoutDate(workoutId, '2021-02-02');
      expect((await db.workouts.get(workoutId))!.updatedAt).toBeGreaterThan(stale);

      await db.blocks.update(blockId, { updatedAt: stale });
      await repo.moveSet(set.id, 'down'); // single set — no-op move still safe
      await repo.removeBlock(blockId);
      expect((await db.blocks.get(blockId))!.updatedAt).toBeGreaterThan(stale);
    });
  });

  describe('previous performance / "last time"', () => {
    /**
     * A finished session of one exercise, with explicit `date`/`finishedAt` so
     * ordering is deterministic because calendar date and finished time can diverge.
     */
    async function session(
      exercise: string,
      sets: { weight: number; reps: number }[],
      date: string,
      finishedAt: number,
    ): Promise<string> {
      const workout = await repo.startWorkout();
      const block = await repo.addBlock(workout.id, exercise);
      for (const s of sets) await repo.addSet(block.id, s);
      await repo.finishWorkout(workout.id);
      await db.workouts.update(workout.id, { date, finishedAt });
      return workout.id;
    }

    /** A fresh in-progress Workout — the "current" session asking for last time. */
    async function currentWorkout(): Promise<string> {
      return (await repo.startWorkout()).id;
    }

    it('returns the most recent prior Sets for the exercise, copied verbatim', async () => {
      await session(
        SQUAT,
        [
          { weight: 100, reps: 5 },
          { weight: 100, reps: 5 },
          { weight: 95, reps: 5 },
        ],
        '2026-06-01',
        1000,
      );

      const prev = await repo.getPreviousPerformance(SQUAT, await currentWorkout());
      // Real logged values only — nothing averaged, projected, or incremented.
      expect(prev.map((s) => `${s.weight}x${s.reps}`)).toEqual(['100x5', '100x5', '95x5']);
    });

    it('returns [] for an exercise with no history (seeds blank)', async () => {
      const current = await currentWorkout();
      expect(await repo.getPreviousPerformance(SQUAT, current)).toEqual([]);

      // History for a *different* exercise does not count.
      await repo.finishWorkout(current);
      await session(BENCH, [{ weight: 60, reps: 8 }], '2026-06-01', 1000);
      expect(await repo.getPreviousPerformance(SQUAT, await currentWorkout())).toEqual([]);
    });

    it('orders by calendar date, not by finishedAt (honours backdating)', async () => {
      // Later date but earlier finishedAt vs earlier date but later finishedAt.
      await session(SQUAT, [{ weight: 200, reps: 5 }], '2026-06-02', 1000);
      await session(SQUAT, [{ weight: 100, reps: 5 }], '2026-06-01', 2000);

      const prev = await repo.getPreviousPerformance(SQUAT, await currentWorkout());
      expect(prev.map((s) => s.weight)).toEqual([200]); // the later-dated session wins
    });

    it('excludes the Block’s own Workout', async () => {
      const workout = await repo.startWorkout();
      const block = await repo.addBlock(workout.id, SQUAT);
      await repo.addSet(block.id, { weight: 50, reps: 5 });
      await repo.finishWorkout(workout.id);

      // A Block added to this same Workout must not seed from the Workout itself.
      expect(await repo.getPreviousPerformance(SQUAT, workout.id)).toEqual([]);
    });

    it('takes the last Block of the exercise when a session has two', async () => {
      const workout = await repo.startWorkout();
      const first = await repo.addBlock(workout.id, SQUAT);
      await repo.addSet(first.id, { weight: 100, reps: 5 });
      const second = await repo.addBlock(workout.id, SQUAT);
      await repo.addSet(second.id, { weight: 60, reps: 12 });
      await repo.finishWorkout(workout.id);

      const prev = await repo.getPreviousPerformance(SQUAT, await currentWorkout());
      expect(prev.map((s) => `${s.weight}x${s.reps}`)).toEqual(['60x12']); // the later Block
    });

    it('skips sessions/Blocks with no logged Sets, falling through to a real one', async () => {
      await session(SQUAT, [{ weight: 100, reps: 5 }], '2026-06-01', 1000);
      // A more recent session that added a Squat Block but logged nothing.
      const empty = await repo.startWorkout();
      await repo.addBlock(empty.id, SQUAT);
      await repo.finishWorkout(empty.id);
      await db.workouts.update(empty.id, { date: '2026-06-02', finishedAt: 2000 });

      const prev = await repo.getPreviousPerformance(SQUAT, await currentWorkout());
      expect(prev.map((s) => s.weight)).toEqual([100]); // fell through the empty Block
    });

    it('never points forward when editing a past Workout', async () => {
      await session(SQUAT, [{ weight: 100, reps: 5 }], '2026-06-01', 1000); // before
      const middle = await session(SQUAT, [{ weight: 200, reps: 5 }], '2026-06-02', 2000);
      await session(SQUAT, [{ weight: 300, reps: 5 }], '2026-06-03', 3000); // after

      // Adding a Squat Block while editing `middle` → the session before it, not after.
      const prev = await repo.getPreviousPerformance(SQUAT, middle);
      expect(prev.map((s) => s.weight)).toEqual([100]);
    });

    it('ignores tombstoned Workouts', async () => {
      await session(SQUAT, [{ weight: 100, reps: 5 }], '2026-06-01', 1000);
      const deleted = await session(SQUAT, [{ weight: 200, reps: 5 }], '2026-06-02', 2000);
      await repo.deleteWorkout(deleted);

      const prev = await repo.getPreviousPerformance(SQUAT, await currentWorkout());
      expect(prev.map((s) => s.weight)).toEqual([100]); // the newer, deleted one is skipped
    });
  });

  describe('custom exercise name resolution in history', () => {
    it('resolves a custom exercise name in the workout view, even after it is archived', async () => {
      const exerciseRepo = createExerciseRepository(db);
      const custom = await exerciseRepo.createCustomExercise({ name: 'Hack Squat' });

      const workout = await repo.startWorkout();
      await repo.addBlock(workout.id, custom.id);

      // Live custom resolves its name like any built-in.
      let view = await repo.getWorkoutView(workout.id);
      expect(view?.blocks[0]?.exercise?.name).toBe('Hack Squat');

      // Archiving removes it from the picker but history still resolves the name.
      await exerciseRepo.archiveCustomExercise(custom.id);
      view = await repo.getWorkoutView(workout.id);
      expect(view?.blocks[0]?.exercise?.name).toBe('Hack Squat');
    });
  });
});
