import Dexie, { type Table } from 'dexie';

import type {
  Block,
  CustomExercise,
  ExercisePreference,
  Workout,
  WorkoutSet,
} from '#/domain/types.ts';

/**
 * Dexie/IndexedDB schema — the *sole* storage implementation behind the
 * repository (ADR 0001). Nothing outside the repository should touch this.
 *
 * Primary key is the client-generated `id` (no auto-increment). Secondary
 * indexes cover only the lookups the repository runs. `deletedAt` is indexed
 * but tombstones are filtered in code (IndexedDB does not index `null`
 * reliably), so every read excludes deleted rows explicitly.
 */
export class HitTheJimDB extends Dexie {
  workouts!: Table<Workout, string>;
  blocks!: Table<Block, string>;
  sets!: Table<WorkoutSet, string>;
  exercisePreferences!: Table<ExercisePreference, string>;
  exercises!: Table<CustomExercise, string>;

  constructor(name = 'hit-the-jim') {
    super(name);
    this.version(1).stores({
      workouts: 'id, date, finishedAt',
      blocks: 'id, workoutId, orderKey',
      sets: 'id, blockId, orderKey',
    });
    // v2 (slice 04): per-user ExercisePreference, keyed by `id`, looked up by
    // `exerciseId` for the pin upsert. `pinned` is filtered in code, not indexed.
    this.version(2).stores({
      exercisePreferences: 'id, exerciseId',
    });
    // v3 (slice 06): user-authored custom Exercises. Built-ins stay in code; only
    // customs persist here. Looked up by primary `id` (name resolution) and scanned
    // in code for the live-catalog union and the dup check; `name`/`deletedAt` are
    // not indexed (case-insensitive matching and tombstone filtering live in code).
    this.version(3).stores({
      exercises: 'id',
    });
  }
}

/** App-wide singleton. Dexie opens lazily on first query, so this is inert until used. */
export const db = new HitTheJimDB();
