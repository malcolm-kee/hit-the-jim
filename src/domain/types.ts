// Domain types for Hit the Jim. Vocabulary follows CONTEXT.md; the sync-ready
// record shapes follow ADR 0001 (every user record carries id/createdAt/updatedAt/
// deletedAt so it can later merge across devices without a painful migration).

export type Unit = 'kg' | 'lb';

/** The fixed set of Exercise categories, as a runtime tuple so the UI Select and
 * the create-exercise validation enum stay in lockstep with the `Category` type. */
export const CATEGORIES = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core'] as const;

export type Category = (typeof CATEGORIES)[number];

/**
 * Fields every syncable user record carries from day one (ADR 0001):
 * - `id`        client-generated UUID v7 (time-ordered; never collides across devices)
 * - `createdAt` / `updatedAt`  epoch ms — raw material for last-write-wins reconciliation
 * - `deletedAt` soft-delete tombstone; the row stays, all queries filter it out
 */
export interface SyncMeta {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

/** A dated, concrete training session. In-progress while `finishedAt` is null. */
export interface Workout extends SyncMeta {
  /** Local calendar day the session belongs to, `YYYY-MM-DD`. */
  date: string;
  /** Null === in-progress (and the resume target); a timestamp once finished. */
  finishedAt: number | null;
  /** Resolved from the default-unit resolver at creation and never auto-converted. */
  unit: Unit;
  /** One optional free-text note for the whole session. */
  note?: string;
}

/** One Exercise's grouping of ordered Sets within a single Workout. */
export interface Block extends SyncMeta {
  workoutId: string;
  exerciseId: string;
  /** Null/absent === still being logged; timestamp once the Block is marked done. */
  doneAt?: number | null;
  /** Fractional order key (ADR 0001) — insert/reorder mutates one row, not all siblings. */
  orderKey: string;
}

/**
 * A single performance of an Exercise, measured as exactly `weight × reps`.
 * The domain calls this a "Set"; the type is named `WorkoutSet` to avoid
 * shadowing the global `Set`.
 */
export interface WorkoutSet extends SyncMeta {
  blockId: string;
  /** Externally loaded weight; must be > 0 (bodyweight is out of scope). */
  weight: number;
  /** Repetitions; integer > 0. */
  reps: number;
  orderKey: string;
}

/**
 * A how-to link the user can attach to an Exercise to remember correct form: a
 * URL with an optional display label. Built-in Exercises may also ship curated
 * References in their static definition; what the user sees is the shipped set
 * merged with their own. References are links, never inline text.
 */
export interface Reference {
  /** An http(s) link; validated at the boundary and stored as entered. */
  url: string;
  /** Optional display label; the bare url is shown when absent. */
  label?: string;
}

/**
 * A user-authored Reference stored on an ExercisePreference. Carries a stable
 * client-generated `id` so a single link can be removed without disturbing the
 * others. The whole ExercisePreference record is the sync unit (ADR 0001), so its
 * `references` array is rewritten wholesale on every add/remove — the `id` is for
 * removal ergonomics, not sync correctness.
 */
export interface UserReference extends Reference {
  id: string;
}

/** A movement definition. Reusable; lives in a catalog. A noun, not a performance. */
export interface Exercise {
  id: string;
  name: string;
  category?: Category;
  /**
   * Optional search-only aliases (regional names, Traditional Chinese, English
   * names, or common acronyms like `RDL` / `OHP`) shipped with Built-in Exercises.
   * Read-only metadata used by `filterCatalog`; never persisted to IndexedDB.
   */
  searchAliases?: readonly string[];
  /**
   * Curated how-to links shipped with a Built-in Exercise. Read-only:
   * merged for display under the user's own ExercisePreference.references, never
   * mutated. Custom Exercises don't ship References (the field stays absent).
   */
  references?: readonly Reference[];
}

/**
 * A user-authored Exercise. It IS an Exercise (same catalog face the picker and
 * history render) but, unlike read-only built-ins, it carries the sync-ready
 * fields (ADR 0001) so it can sync and be **archived**: a soft delete stamps
 * `deletedAt`, removing it from the picker while the retained row keeps resolving
 * its name in past Workouts. Built-ins live in code and never persist here; only
 * customs do.
 */
export interface CustomExercise extends Exercise, SyncMeta {}

/**
 * The user's personal layer over an Exercise (Built-in or Custom), keyed by
 * `exerciseId`. Per-user data that syncs (ADR 0001); it is never written onto
 * the (possibly read-only) Exercise definition. Holds the `pinned` flag and the
 * user's own `references`.
 */
export interface ExercisePreference extends SyncMeta {
  exerciseId: string;
  /** Pinned Exercises lead the picker's default short list. */
  pinned: boolean;
  /**
   * The user's own how-to links for this Exercise, merged at read time with any
   * curated References a Built-in ships. Absent on older records (treated as
   * empty); not indexed, so it needs no Dexie migration.
   */
  references?: UserReference[];
}
