import { generateKeyBetween } from 'fractional-indexing';

import { db as appDb, type HitTheJimDB } from '#/db/schema.ts';
import { now, today } from '#/domain/clock.ts';
import { newId } from '#/domain/ids.ts';
import {
  aggregateTrainingActivity,
  type TrainingActivityData,
} from '#/domain/training-activity.ts';
import type { Block, Category, Exercise, Workout, WorkoutSet } from '#/domain/types.ts';
import { resolveDefaultUnit } from '#/domain/unit.ts';
import { setInputSchema, type SetInput } from '#/domain/validation.ts';

import { resolveExercises } from './exercise-repository.ts';

/** Thrown when starting a Workout while another is still in progress. */
export class InProgressWorkoutExistsError extends Error {
  constructor() {
    super('An in-progress workout already exists — resume or finish it first.');
    this.name = 'InProgressWorkoutExistsError';
  }
}

/** A Block with its resolved Exercise and ordered Sets — the unit the logging UI renders. */
export interface BlockView {
  block: Block;
  /** Resolved from the catalog; undefined if the id no longer resolves (defensive). */
  exercise: Exercise | undefined;
  sets: WorkoutSet[];
  /**
   * Whether this Block should render as done. Derived from `block.doneAt` and the
   * parent Workout's finished state so pre-`doneAt` finished Workouts remain
   * backward-compatible.
   */
  done: boolean;
}

/** A Workout plus its ordered Blocks — everything needed to render one session. */
export interface WorkoutView {
  workout: Workout;
  blocks: BlockView[];
}

/** A finished Workout with cheap aggregate counts — the unit the history list renders. */
export interface WorkoutSummary {
  workout: Workout;
  /** Number of (non-tombstoned) Blocks in the Workout. */
  blockCount: number;
  /** Number of (non-tombstoned) Sets across all the Workout's Blocks. */
  setCount: number;
}

/** Most recently finished Workout plus resolved Exercise categories from its live Blocks. */
export interface LatestFinishedWorkout {
  workout: Workout;
  finishedAt: number;
  /** Distinct resolved Exercise categories on live Blocks (unknown/unset categories omitted). */
  categories: Category[];
}

/**
 * The one repository every domain read/write goes through (ADR 0001). Methods are
 * intent-named, not generic CRUD: sync-ready field stamping, fractional
 * orderKey math, and the one-in-progress invariant all live in here so callers
 * do not re-implement them. Dexie is the only implementation.
 *
 * Reads are plain promises; the UI subscribes to live updates by passing them
 * to dexie-react-hooks' `useLiveQuery`, which re-runs them on any write.
 */
export interface WorkoutRepository {
  /** The single in-progress Workout (the resume target), or undefined. */
  getActiveWorkout(): Promise<Workout | undefined>;
  /**
   * Most recently finished, non-tombstoned Workout along with the resolved Exercise
   * categories of its live Blocks, or undefined if there is no finished history.
   */
  getLatestFinishedWorkout(): Promise<LatestFinishedWorkout | undefined>;
  /**
   * Finished Workouts for the history list, most recently finished first, each
   * with block/set counts. Excludes in-progress (`finishedAt == null`) and
   * tombstoned (`deletedAt != null`) Workouts.
   */
  listFinishedWorkouts(): Promise<WorkoutSummary[]>;
  /**
   * Fixed eight-week descriptive activity ending in the current calendar week.
   * Weeks start Monday; counts use Workout.date and include only finished,
   * non-tombstoned Workouts.
   */
  getTrainingActivity(referenceDate?: string): Promise<TrainingActivityData>;
  /** A full Workout with ordered Blocks/Sets, or undefined if missing/deleted. */
  getWorkoutView(workoutId: string): Promise<WorkoutView | undefined>;
  /**
   * Previous performance ("last time") for an Exercise: the ordered Sets the user
   * most recently logged for it, to display above a Block and seed its first Set.
   * A filtered _read_ of real Sets — nothing is averaged, projected, or incremented.
   *
   * "Most recent" is by calendar `date` (then `finishedAt`), among finished,
   * non-tombstoned Workouts, excluding the Block's own `currentWorkoutId` and any
   * session more recent than it — so live logging sees the last finished session,
   * and editing a past Workout sees the session before it, never a later one. Within
   * that session it takes the *last* Block of the Exercise (CONTEXT allows two),
   * skipping Blocks/Workouts with no logged Sets. `[]` means no history.
   */
  getPreviousPerformance(exerciseId: string, currentWorkoutId: string): Promise<WorkoutSet[]>;
  /**
   * Latest time each Exercise was selected into a non-tombstoned Workout. Derived
   * from live Blocks, so there is no separate preference field to sync or migrate.
   */
  getExerciseLastSelectedAt(): Promise<Map<string, number>>;
  /** Create a new in-progress Workout. Throws if one already exists. */
  startWorkout(): Promise<Workout>;
  /** Append an empty Block referencing one Exercise. */
  addBlock(workoutId: string, exerciseId: string): Promise<Block>;
  /** Append a validated Set to a Block. Throws on invalid weight/reps. */
  addSet(blockId: string, input: SetInput): Promise<WorkoutSet>;
  /** Change a Set's weight/reps. Throws on invalid weight/reps. */
  updateSet(setId: string, input: SetInput): Promise<void>;
  /** Mark one Block as done, collapsing its logging inputs in the UI. */
  markBlockDone(blockId: string): Promise<void>;
  /** Soft-delete a Set (tombstone); it leaves all reads but the row is retained. */
  removeSet(setId: string): Promise<void>;
  /** Soft-delete a Block and cascade-tombstone its Sets. */
  removeBlock(blockId: string): Promise<void>;
  /**
   * Reorder a Block one position up/down among its live siblings, mutating only
   * the moved row's `orderKey` (no sibling renumbering). No-op at the end stops.
   */
  moveBlock(blockId: string, direction: 'up' | 'down'): Promise<void>;
  /** Reorder a Set one position up/down within its Block; mutates only the moved row. */
  moveSet(setId: string, direction: 'up' | 'down'): Promise<void>;
  /** Set (or clear) the Workout's free-text note. */
  updateWorkoutNote(workoutId: string, note: string): Promise<void>;
  /** Change the Workout's calendar day (`YYYY-MM-DD`); backdating is allowed. */
  updateWorkoutDate(workoutId: string, date: string): Promise<void>;
  /** Stamp `finishedAt`; the Workout is then no longer the resume target. */
  finishWorkout(workoutId: string): Promise<void>;
  /** Soft-delete the whole Workout (tombstone); it leaves history, the row is retained. */
  deleteWorkout(workoutId: string): Promise<void>;
}

function byOrderKey(a: { orderKey: string }, b: { orderKey: string }): number {
  if (a.orderKey < b.orderKey) return -1;
  if (a.orderKey > b.orderKey) return 1;
  return 0;
}

export function createWorkoutRepository(db: HitTheJimDB): WorkoutRepository {
  /** Fresh sync-ready fields for a new user record (ADR 0001). */
  function syncMeta(): { id: string; createdAt: number; updatedAt: number; deletedAt: null } {
    const ts = now();
    return { id: newId(), createdAt: ts, updatedAt: ts, deletedAt: null };
  }

  function touch(workoutId: string): Promise<number> {
    return db.workouts.update(workoutId, { updatedAt: now() });
  }

  async function getActiveWorkout(): Promise<Workout | undefined> {
    // At most one in-progress Workout: finishedAt === null, excluding tombstones.
    return db.workouts.filter((w) => w.finishedAt === null && w.deletedAt === null).first();
  }

  return {
    getActiveWorkout,

    async getLatestFinishedWorkout() {
      let latest: (Workout & { finishedAt: number }) | undefined;
      for (const workout of await db.workouts.toArray()) {
        if (workout.finishedAt === null || workout.deletedAt !== null) continue;
        if (!latest || workout.finishedAt > latest.finishedAt) {
          latest = workout as Workout & { finishedAt: number };
        }
      }
      if (!latest) return undefined;

      const blocks = (await db.blocks.where('workoutId').equals(latest.id).toArray()).filter(
        (b) => b.deletedAt === null,
      );
      const exercises = await resolveExercises(
        db,
        blocks.map((b) => b.exerciseId),
      );
      const categorySet = new Set<Category>();
      for (const block of blocks) {
        const category = exercises.get(block.exerciseId)?.category;
        if (category) categorySet.add(category);
      }

      return {
        workout: latest,
        finishedAt: latest.finishedAt,
        categories: [...categorySet],
      };
    },

    async listFinishedWorkouts() {
      // Tombstone filtering lives here (ADR 0001): every read excludes deleted rows.
      const finished = (await db.workouts.toArray())
        .filter((w) => w.finishedAt !== null && w.deletedAt === null)
        .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));

      return Promise.all(
        finished.map(async (workout): Promise<WorkoutSummary> => {
          const blocks = (await db.blocks.where('workoutId').equals(workout.id).toArray()).filter(
            (b) => b.deletedAt === null,
          );
          const setCounts = await Promise.all(
            blocks.map((b) =>
              db.sets
                .where('blockId')
                .equals(b.id)
                .toArray()
                .then((sets) => sets.filter((s) => s.deletedAt === null).length),
            ),
          );
          return {
            workout,
            blockCount: blocks.length,
            setCount: setCounts.reduce((sum, n) => sum + n, 0),
          };
        }),
      );
    },

    async getTrainingActivity(referenceDate = today()) {
      return aggregateTrainingActivity(await db.workouts.toArray(), referenceDate);
    },

    async getWorkoutView(workoutId) {
      const workout = await db.workouts.get(workoutId);
      if (!workout || workout.deletedAt !== null) return undefined;

      const blocks = (await db.blocks.where('workoutId').equals(workoutId).toArray())
        .filter((b) => b.deletedAt === null)
        .sort(byOrderKey);

      // Resolve names once for every Block — built-ins from code, customs from the
      // exercises table (archived ones included, so history outlives the picker).
      const exercises = await resolveExercises(
        db,
        blocks.map((b) => b.exerciseId),
      );

      const blockViews = await Promise.all(
        blocks.map(async (block): Promise<BlockView> => {
          const sets = (await db.sets.where('blockId').equals(block.id).toArray())
            .filter((s) => s.deletedAt === null)
            .sort(byOrderKey);
          return {
            block,
            exercise: exercises.get(block.exerciseId),
            sets,
            done: block.doneAt != null || workout.finishedAt !== null,
          };
        }),
      );

      return { workout, blocks: blockViews };
    },

    async getPreviousPerformance(exerciseId, currentWorkoutId) {
      const current = await db.workouts.get(currentWorkoutId);

      // Candidate sessions: finished, not tombstoned, and never the Block's own.
      let candidates = (await db.workouts.toArray()).filter(
        (w) => w.finishedAt !== null && w.deletedAt === null && w.id !== currentWorkoutId,
      );
      // "Last time" never points forward: when the Block lives in a finished Workout
      // (editing history), only sessions on or before it count. An in-progress
      // Workout is "now", so every finished session precedes it — no bound applied.
      if (current && current.finishedAt !== null) {
        candidates = candidates.filter((w) =>
          w.date !== current.date
            ? w.date < current.date
            : (w.finishedAt ?? 0) <= (current.finishedAt ?? 0),
        );
      }
      // Most recent first: calendar date desc, then finishedAt desc.
      candidates.sort((a, b) =>
        a.date !== b.date
          ? b.date.localeCompare(a.date)
          : (b.finishedAt ?? 0) - (a.finishedAt ?? 0),
      );

      for (const workout of candidates) {
        // The last Block of this Exercise in the session that actually logged Sets
        // — the most recent Sets for it. Skip empty Blocks; if none logged Sets,
        // fall through to the previous session.
        const blocks = (await db.blocks.where('workoutId').equals(workout.id).toArray())
          .filter((b) => b.deletedAt === null && b.exerciseId === exerciseId)
          .sort(byOrderKey);
        for (let i = blocks.length - 1; i >= 0; i -= 1) {
          const sets = (await db.sets.where('blockId').equals(blocks[i]!.id).toArray())
            .filter((s) => s.deletedAt === null)
            .sort(byOrderKey);
          if (sets.length > 0) return sets;
        }
      }
      return [];
    },

    async getExerciseLastSelectedAt() {
      const workouts = new Map(
        (await db.workouts.toArray())
          .filter((w) => w.deletedAt === null)
          .map((workout) => [workout.id, workout]),
      );
      const lastSelectedAt = new Map<string, number>();
      for (const block of await db.blocks.toArray()) {
        if (block.deletedAt !== null || !workouts.has(block.workoutId)) continue;
        const existing = lastSelectedAt.get(block.exerciseId) ?? 0;
        if (block.createdAt > existing) lastSelectedAt.set(block.exerciseId, block.createdAt);
      }
      return lastSelectedAt;
    },

    async startWorkout() {
      return db.transaction('rw', db.workouts, async () => {
        if (await getActiveWorkout()) throw new InProgressWorkoutExistsError();
        const workout: Workout = {
          ...syncMeta(),
          date: today(),
          finishedAt: null,
          unit: resolveDefaultUnit(),
        };
        await db.workouts.add(workout);
        return workout;
      });
    },

    async addBlock(workoutId, exerciseId) {
      return db.transaction('rw', db.workouts, db.blocks, async () => {
        const workout = await db.workouts.get(workoutId);
        if (!workout || workout.deletedAt !== null) {
          throw new Error(`Workout ${workoutId} not found`);
        }
        const siblings = (await db.blocks.where('workoutId').equals(workoutId).toArray())
          .filter((b) => b.deletedAt === null)
          .sort(byOrderKey);
        const block: Block = {
          ...syncMeta(),
          workoutId,
          exerciseId,
          doneAt: workout.finishedAt === null ? null : now(),
          orderKey: generateKeyBetween(siblings.at(-1)?.orderKey ?? null, null),
        };
        await db.blocks.add(block);
        await touch(workoutId);
        return block;
      });
    },

    async addSet(blockId, input) {
      // Re-validate at the repository boundary; throws ZodError if invalid.
      const { weight, reps } = setInputSchema.parse(input);
      return db.transaction('rw', db.blocks, db.sets, async () => {
        const block = await db.blocks.get(blockId);
        if (!block || block.deletedAt !== null) {
          throw new Error(`Block ${blockId} not found`);
        }
        const siblings = (await db.sets.where('blockId').equals(blockId).toArray())
          .filter((s) => s.deletedAt === null)
          .sort(byOrderKey);
        const set: WorkoutSet = {
          ...syncMeta(),
          blockId,
          weight,
          reps,
          orderKey: generateKeyBetween(siblings.at(-1)?.orderKey ?? null, null),
        };
        await db.sets.add(set);
        return set;
      });
    },

    async updateSet(setId, input) {
      const { weight, reps } = setInputSchema.parse(input);
      await db.sets.update(setId, { weight, reps, updatedAt: now() });
    },

    async markBlockDone(blockId) {
      await db.transaction('rw', db.blocks, db.workouts, async () => {
        const block = await db.blocks.get(blockId);
        if (!block || block.deletedAt !== null) throw new Error(`Block ${blockId} not found`);
        const ts = now();
        await db.blocks.update(blockId, { doneAt: ts, updatedAt: ts });
        await touch(block.workoutId);
      });
    },

    async removeSet(setId) {
      const ts = now();
      await db.sets.update(setId, { deletedAt: ts, updatedAt: ts });
    },

    async removeBlock(blockId) {
      // Cascade: tombstone the Block and each of its live Sets, so no orphaned
      // Set survives a future un-delete or sync (ADR 0001 — rows, never removed).
      await db.transaction('rw', db.blocks, db.sets, async () => {
        const ts = now();
        const sets = (await db.sets.where('blockId').equals(blockId).toArray()).filter(
          (s) => s.deletedAt === null,
        );
        await Promise.all(sets.map((s) => db.sets.update(s.id, { deletedAt: ts, updatedAt: ts })));
        await db.blocks.update(blockId, { deletedAt: ts, updatedAt: ts });
      });
    },

    async moveBlock(blockId, direction) {
      await db.transaction('rw', db.blocks, async () => {
        const block = await db.blocks.get(blockId);
        if (!block || block.deletedAt !== null) throw new Error(`Block ${blockId} not found`);
        const siblings = (await db.blocks.where('workoutId').equals(block.workoutId).toArray())
          .filter((b) => b.deletedAt === null)
          .sort(byOrderKey);
        const orderKey = orderKeyForMove(siblings, blockId, direction);
        if (orderKey === null) return; // already at the end in that direction — no-op
        await db.blocks.update(blockId, { orderKey, updatedAt: now() });
      });
    },

    async moveSet(setId, direction) {
      await db.transaction('rw', db.sets, async () => {
        const set = await db.sets.get(setId);
        if (!set || set.deletedAt !== null) throw new Error(`Set ${setId} not found`);
        const siblings = (await db.sets.where('blockId').equals(set.blockId).toArray())
          .filter((s) => s.deletedAt === null)
          .sort(byOrderKey);
        const orderKey = orderKeyForMove(siblings, setId, direction);
        if (orderKey === null) return; // already at the end in that direction — no-op
        await db.sets.update(setId, { orderKey, updatedAt: now() });
      });
    },

    async updateWorkoutNote(workoutId, note) {
      await db.workouts.update(workoutId, { note, updatedAt: now() });
    },

    async updateWorkoutDate(workoutId, date) {
      await db.workouts.update(workoutId, { date, updatedAt: now() });
    },

    async finishWorkout(workoutId) {
      const ts = now();
      await db.transaction('rw', db.workouts, db.blocks, async () => {
        const blocks = (await db.blocks.where('workoutId').equals(workoutId).toArray()).filter(
          (b) => b.deletedAt === null && b.doneAt == null,
        );
        await Promise.all(blocks.map((b) => db.blocks.update(b.id, { doneAt: ts, updatedAt: ts })));
        await db.workouts.update(workoutId, { finishedAt: ts, updatedAt: ts });
      });
    },

    async deleteWorkout(workoutId) {
      const ts = now();
      await db.workouts.update(workoutId, { deletedAt: ts, updatedAt: ts });
    },
  };
}

/**
 * The new `orderKey` for moving `id` one slot `up`/`down` among `siblings`
 * (sorted ascending). Returns the fractional key strictly between the two rows
 * it lands between — so only the moved row changes. `null` means it's already at
 * that end (the caller treats it as a no-op).
 */
function orderKeyForMove(
  siblings: { id: string; orderKey: string }[],
  id: string,
  direction: 'up' | 'down',
): string | null {
  const i = siblings.findIndex((s) => s.id === id);
  if (i === -1) return null;
  if (direction === 'up') {
    if (i === 0) return null;
    return generateKeyBetween(siblings[i - 2]?.orderKey ?? null, siblings[i - 1]!.orderKey);
  }
  if (i === siblings.length - 1) return null;
  return generateKeyBetween(siblings[i + 1]!.orderKey, siblings[i + 2]?.orderKey ?? null);
}

/** App-wide repository over the singleton Dexie database. */
export const workoutRepository = createWorkoutRepository(appDb);
