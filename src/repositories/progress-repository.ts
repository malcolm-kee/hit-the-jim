import { db as appDb, type HitTheJimDB } from '#/db/schema.ts';
import type { Block, Exercise, Unit, Workout, WorkoutSet } from '#/domain/types.ts';

import { resolveExercises } from './exercise-repository.ts';

export interface ProgressBlock {
  block: Block;
  sets: WorkoutSet[];
}

export interface ExerciseProgressPoint {
  workout: Workout;
  bestSet: WorkoutSet;
  blocks: ProgressBlock[];
}

export interface ExerciseProgress {
  exerciseId: string;
  /** Undefined only when a historical id no longer resolves defensively. */
  exercise: Exercise | undefined;
  /** Unit from the most recent applicable Workout. */
  defaultUnit: Unit;
  units: Unit[];
  /** Oldest to newest within each Unit. */
  pointsByUnit: Record<Unit, ExerciseProgressPoint[]>;
  /** Most recent applicable point, regardless of Unit. */
  latestPoint: ExerciseProgressPoint;
}

export interface ProgressRepository {
  /**
   * Exercises with at least one valid Set in a finished Workout, newest applicable
   * Workout first. Derived values are returned only; none are persisted.
   */
  listExerciseProgress(): Promise<ExerciseProgress[]>;
  /** Most frequently logged Exercises, breaking ties by most recent Workout. */
  listPopularExerciseProgress(limit: number): Promise<ExerciseProgress[]>;
  /** One Exercise's progress, or undefined when it has no applicable history. */
  getExerciseProgress(exerciseId: string): Promise<ExerciseProgress | undefined>;
}

function byOrderKey(a: { orderKey: string }, b: { orderKey: string }): number {
  return a.orderKey.localeCompare(b.orderKey);
}

/** Calendar date ascending, then finish time ascending, then id for a total order. */
function byWorkoutTime(a: Workout, b: Workout): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.finishedAt !== b.finishedAt) return (a.finishedAt ?? 0) - (b.finishedAt ?? 0);
  return a.id.localeCompare(b.id);
}

function isValidSet(set: WorkoutSet): boolean {
  return (
    set.deletedAt === null &&
    Number.isFinite(set.weight) &&
    set.weight > 0 &&
    Number.isInteger(set.reps) &&
    set.reps > 0
  );
}

/** Greatest weight wins; equal weights use the greater rep count. */
function bestSet(sets: readonly WorkoutSet[]): WorkoutSet {
  return sets.reduce((best, candidate) => {
    if (candidate.weight !== best.weight) return candidate.weight > best.weight ? candidate : best;
    return candidate.reps > best.reps ? candidate : best;
  });
}

export function createProgressRepository(db: HitTheJimDB): ProgressRepository {
  async function listExerciseProgress(): Promise<ExerciseProgress[]> {
    const [allWorkouts, allBlocks, allSets] = await Promise.all([
      db.workouts.toArray(),
      db.blocks.toArray(),
      db.sets.toArray(),
    ]);
    const workouts = allWorkouts
      .filter((workout) => workout.deletedAt === null && workout.finishedAt !== null)
      .sort(byWorkoutTime);
    const workoutById = new Map(workouts.map((workout) => [workout.id, workout]));
    const blocksByWorkout = new Map<string, Block[]>();
    for (const block of allBlocks) {
      if (block.deletedAt !== null || !workoutById.has(block.workoutId)) continue;
      const blocks = blocksByWorkout.get(block.workoutId) ?? [];
      blocks.push(block);
      blocksByWorkout.set(block.workoutId, blocks);
    }
    for (const blocks of blocksByWorkout.values()) blocks.sort(byOrderKey);

    const setsByBlock = new Map<string, WorkoutSet[]>();
    for (const set of allSets) {
      if (!isValidSet(set)) continue;
      const sets = setsByBlock.get(set.blockId) ?? [];
      sets.push(set);
      setsByBlock.set(set.blockId, sets);
    }
    for (const sets of setsByBlock.values()) sets.sort(byOrderKey);

    const pointsByExercise = new Map<string, ExerciseProgressPoint[]>();
    for (const workout of workouts) {
      const groupedBlocks = new Map<string, ProgressBlock[]>();
      for (const block of blocksByWorkout.get(workout.id) ?? []) {
        const sets = setsByBlock.get(block.id) ?? [];
        // Empty Blocks are not applicable history.
        if (sets.length === 0) continue;
        const blocks = groupedBlocks.get(block.exerciseId) ?? [];
        blocks.push({ block, sets });
        groupedBlocks.set(block.exerciseId, blocks);
      }
      for (const [exerciseId, blocks] of groupedBlocks) {
        const allExerciseSets = blocks.flatMap((block) => block.sets);
        const point: ExerciseProgressPoint = {
          workout,
          bestSet: bestSet(allExerciseSets),
          blocks,
        };
        const points = pointsByExercise.get(exerciseId) ?? [];
        points.push(point);
        pointsByExercise.set(exerciseId, points);
      }
    }

    const exercises = await resolveExercises(db, [...pointsByExercise.keys()]);
    return [...pointsByExercise.entries()]
      .map(([exerciseId, points]): ExerciseProgress => {
        const latestPoint = points.at(-1)!;
        const kg = points.filter((point) => point.workout.unit === 'kg');
        const lb = points.filter((point) => point.workout.unit === 'lb');
        return {
          exerciseId,
          exercise: exercises.get(exerciseId),
          defaultUnit: latestPoint.workout.unit,
          units: (['kg', 'lb'] as const).filter((unit) => (unit === 'kg' ? kg : lb).length > 0),
          pointsByUnit: { kg, lb },
          latestPoint,
        };
      })
      .sort((a, b) => byWorkoutTime(b.latestPoint.workout, a.latestPoint.workout));
  }

  return {
    listExerciseProgress,
    async listPopularExerciseProgress(limit) {
      if (limit <= 0) return [];
      return (await listExerciseProgress())
        .sort((a, b) => {
          const aCount = a.pointsByUnit.kg.length + a.pointsByUnit.lb.length;
          const bCount = b.pointsByUnit.kg.length + b.pointsByUnit.lb.length;
          if (aCount !== bCount) return bCount - aCount;
          const recent = byWorkoutTime(b.latestPoint.workout, a.latestPoint.workout);
          if (recent !== 0) return recent;
          return a.exerciseId.localeCompare(b.exerciseId);
        })
        .slice(0, limit);
    },
    async getExerciseProgress(exerciseId) {
      return (await listExerciseProgress()).find((progress) => progress.exerciseId === exerciseId);
    },
  };
}

export const progressRepository = createProgressRepository(appDb);
