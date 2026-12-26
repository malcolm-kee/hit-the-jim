import { db as appDb, type HitTheJimDB } from '#/db/schema.ts';
import { now } from '#/domain/clock.ts';
import { BUILTIN_EXERCISES, getExercise } from '#/domain/exercises.ts';
import { newId } from '#/domain/ids.ts';
import type {
  Category,
  CustomExercise,
  Exercise,
  ExercisePreference,
  Reference,
  UserReference,
} from '#/domain/types.ts';
import {
  customExerciseInputSchema,
  referenceInputSchema,
  type CustomExerciseInput,
  type ReferenceInput,
} from '#/domain/validation.ts';
import { compareLocalizedStrings } from '#/lib/locale.ts';
import { m } from '#/paraglide/messages.js';

/** Thrown when creating a Custom Exercise whose name already exists in the live catalog. */
export class DuplicateExerciseNameError extends Error {
  constructor(name: string) {
    super(m.errorDuplicateExerciseName({ name }));
    this.name = 'DuplicateExerciseNameError';
  }
}

/** A catalog Exercise annotated with the user's pin state — the unit the picker renders. */
export interface ExerciseListItem {
  exercise: Exercise;
  /** Whether the user has pinned this Exercise (its live ExercisePreference says so). */
  pinned: boolean;
  /** True for user-authored Custom Exercises (archivable); false for read-only built-ins. */
  custom: boolean;
}

/** The picker's two browse controls: a category chip and the search box. */
export interface CatalogFilter {
  /** The active category chip, or null for the "All" chip. */
  category: Category | null;
  /** The raw search query (trimmed + lower-cased internally). */
  query: string;
}

function matchesExerciseQuery(exercise: Exercise, normalizedQuery: string): boolean {
  const candidates = exercise.searchAliases
    ? [exercise.name, ...exercise.searchAliases]
    : [exercise.name];
  const lowered = candidates.map((value) => value.toLowerCase());
  if (lowered.some((value) => value.includes(normalizedQuery))) return true;

  // Support multi-word queries (e.g. "barbell squat" or "杠铃 硬举") where every
  // token appears somewhere in the name or its search aliases.
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return false;
  return tokens.every((token) => lowered.some((value) => value.includes(token)));
}

/**
 * Filter the annotated catalog for the picker's category-browse. The
 * rules, applied to each item:
 * - with **neither** a category chip nor a query → show only **pinned** Exercises
 *   (the default short list);
 * - a category chip narrows to that Category (pinned **and** unpinned);
 * - a query narrows by case-insensitive substring (or multi-token match) against
 *   the Exercise's name and any shipped `searchAliases`;
 * - a chip and a query combine (logical AND).
 *
 * `items` is assumed already pinned-first sorted (as `listExercises` returns), so
 * filtering preserves pinned-first ordering for free — a pinned go-to still leads
 * its category.
 */
export function filterCatalog(
  items: readonly ExerciseListItem[],
  { category, query }: CatalogFilter,
): ExerciseListItem[] {
  const q = query.trim().toLowerCase();
  // "Browsing" = the user has expressed an intent past the default; only then do
  // unpinned Exercises surface. Empty query + "All" chip keeps the short list.
  const browsing = q.length > 0 || category !== null;
  return items.filter((it) => {
    if (!browsing) return it.pinned;
    if (category !== null && it.exercise.category !== category) return false;
    if (q.length > 0 && !matchesExerciseQuery(it.exercise, q)) return false;
    return true;
  });
}

/**
 * A Reference as the UI consumes it: the merged, display-ready view of an
 * Exercise's how-to links. `shipped` entries come from a Built-in's read-only
 * static definition and have no remove control; `user` entries are the person's
 * own, carrying the `id` needed to remove exactly one. Shipped entries lead, then
 * the user's in insertion order.
 */
export type ResolvedReference =
  | ({ source: 'shipped' } & Reference)
  | ({ source: 'user' } & UserReference);

/** The Exercise face for a custom row, stripped of its sync metadata. */
function toExercise(row: CustomExercise): Exercise {
  return { id: row.id, name: row.name, category: row.category };
}

/**
 * Resolve a set of Exercise ids to their definitions — the shared helper both
 * repositories use to put names on stored `exerciseId`s. Built-ins resolve from
 * code; customs resolve from the `exercises` table **including tombstoned rows**,
 * so an archived Custom Exercise still resolves its name in past Workouts. A
 * read-only join over the shared Dexie handle — neither repository imports
 * the other. Ids that resolve to nothing are simply absent from the returned map.
 */
export async function resolveExercises(
  db: HitTheJimDB,
  ids: readonly string[],
): Promise<Map<string, Exercise>> {
  const resolved = new Map<string, Exercise>();
  const customIds: string[] = [];
  for (const id of ids) {
    const builtin = getExercise(id);
    if (builtin) resolved.set(id, builtin);
    else if (!resolved.has(id)) customIds.push(id);
  }
  if (customIds.length > 0) {
    // Archived rows resolve too: history must outlive the picker.
    for (const row of await db.exercises.bulkGet(customIds)) {
      if (row) resolved.set(row.id, toExercise(row));
    }
  }
  return resolved;
}

/**
 * The repository for the exercise/preference aggregate (ADR 0001) — separate from
 * `WorkoutRepository`, which stays workout-only. `ExercisePreference` is per-user
 * data keyed by `exerciseId`; it never touches the (read-only) Exercise
 * definition. Dexie is the only implementation.
 *
 * Reads are plain promises; the UI subscribes to live updates by passing them to
 * dexie-react-hooks' `useLiveQuery`, which re-runs them on any write.
 */
export interface ExerciseRepository {
  /**
   * The full live catalog — built-ins (code) unioned with non-archived Custom
   * Exercises — each annotated with the user's `pinned` flag and a `custom` flag,
   * sorted pinned-first then alphabetically by name. The picker shows the pinned
   * subset by default and filters this same list by name for search-all. Archived
   * customs are excluded here but still resolve via {@link resolveExercises}.
   */
  listExercises(): Promise<ExerciseListItem[]>;
  /**
   * Pin or unpin an Exercise — the picker's single pin action. Upserts the user's
   * ExercisePreference for `exerciseId`: it flips `pinned` and refreshes
   * `updatedAt`, and never deletes the row (references live on the same record,
   * and last-write-wins sync needs the flip to propagate).
   */
  setPinned(exerciseId: string, pinned: boolean): Promise<void>;
  /**
   * Create a user-authored Custom Exercise from the picker. The name is trimmed
   * and required; the category is optional. Rejects a name that
   * case-insensitively matches any **live** Exercise (built-in or non-archived
   * custom) with {@link DuplicateExerciseNameError} — an archived name is free to
   * reuse. The new Exercise is pinned by default, created together with its
   * ExercisePreference in one transaction.
   * Returns the new Exercise so the caller can immediately add it to a Block.
   */
  createCustomExercise(input: CustomExerciseInput): Promise<Exercise>;
  /**
   * Archive a Custom Exercise: a soft delete that stamps `deletedAt` on its row,
   * so it leaves the picker while still resolving its name in past
   * Workouts. The pin preference is left untouched (it simply stops surfacing).
   * Throws for built-in ids — built-ins are read-only and can never be archived.
   */
  archiveCustomExercise(exerciseId: string): Promise<void>;
  /**
   * An Exercise's how-to links for display: the curated References a Built-in
   * ships (read-only) merged with the user's own from their
   * ExercisePreference — shipped first, then the user's in insertion order. Keyed
   * by `exerciseId`, so it resolves for Built-in, Custom, and even archived Custom
   * Exercises alike (references outlive the picker, like history). The BlockCard
   * subscribes via `useLiveQuery`.
   */
  getReferences(exerciseId: string): Promise<ResolvedReference[]>;
  /**
   * Attach a how-to link to an Exercise. The input is validated (an http(s) URL
   * with an optional trimmed label); the new Reference gets a stable
   * id and is appended to the user's ExercisePreference.references. Upserts the
   * preference exactly like {@link setPinned} — find the live row and rewrite its
   * array (refreshing `updatedAt`), or create a new (unpinned) one — so it never
   * disturbs `pinned` and never touches the read-only Exercise definition.
   */
  addReference(exerciseId: string, input: ReferenceInput): Promise<void>;
  /**
   * Remove one of the user's own References by id. Rewrites the live
   * ExercisePreference.references without that entry and refreshes `updatedAt`; a
   * no-op if the preference or id is absent. Shipped (Built-in) References have no
   * id and can't be removed — they're a read-only baseline.
   */
  removeReference(exerciseId: string, referenceId: string): Promise<void>;
}

export function createExerciseRepository(db: HitTheJimDB): ExerciseRepository {
  /** Fresh sync-ready fields for a new user record (ADR 0001). */
  function syncMeta(): { id: string; createdAt: number; updatedAt: number; deletedAt: null } {
    const ts = now();
    return { id: newId(), createdAt: ts, updatedAt: ts, deletedAt: null };
  }

  /** The live (non-tombstoned) preference for an exerciseId, if any. */
  async function getPreference(exerciseId: string): Promise<ExercisePreference | undefined> {
    const prefs = await db.exercisePreferences.where('exerciseId').equals(exerciseId).toArray();
    return prefs.find((p) => p.deletedAt === null);
  }

  return {
    async listExercises() {
      const pinnedIds = new Set(
        (await db.exercisePreferences.toArray())
          .filter((p) => p.deletedAt === null && p.pinned)
          .map((p) => p.exerciseId),
      );
      // The live catalog: read-only built-ins (code) unioned with non-archived
      // Custom Exercises. Archived customs are filtered out here — they only
      // resurface through resolveExercises for history.
      const customs = (await db.exercises.toArray()).filter((e) => e.deletedAt === null);
      const catalog: { exercise: Exercise; custom: boolean }[] = [
        ...BUILTIN_EXERCISES.map((exercise) => ({ exercise, custom: false })),
        ...customs.map((row) => ({ exercise: toExercise(row), custom: true })),
      ];
      // Catalog-driven: a preference for an unknown id simply never surfaces.
      return catalog
        .map(({ exercise, custom }) => ({
          exercise,
          custom,
          pinned: pinnedIds.has(exercise.id),
        }))
        .sort((a, b) => {
          // Pinned block leads; within each block, alphabetical by name.
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return compareLocalizedStrings(a.exercise.name, b.exercise.name);
        });
    },

    async setPinned(exerciseId, pinned) {
      await db.transaction('rw', db.exercisePreferences, async () => {
        const existing = await getPreference(exerciseId);
        if (existing) {
          // Single upsert: flip the flag in place, no second row, no tombstone.
          await db.exercisePreferences.update(existing.id, { pinned, updatedAt: now() });
          return;
        }
        const pref: ExercisePreference = { ...syncMeta(), exerciseId, pinned };
        await db.exercisePreferences.add(pref);
      });
    },

    async createCustomExercise(input) {
      // Re-validate at the repository boundary: trims + requires the name.
      const { name, category } = customExerciseInputSchema.parse(input);
      return db.transaction('rw', db.exercises, db.exercisePreferences, async () => {
        // Reject a name that clashes with any LIVE Exercise (built-in or
        // non-archived custom), case-insensitively. An archived name is free again.
        const lower = name.toLowerCase();
        const clashesBuiltin = BUILTIN_EXERCISES.some((e) => e.name.toLowerCase() === lower);
        const clashesCustom = (await db.exercises.toArray()).some(
          (e) => e.deletedAt === null && e.name.toLowerCase() === lower,
        );
        if (clashesBuiltin || clashesCustom) throw new DuplicateExerciseNameError(name);

        const exercise: CustomExercise = { ...syncMeta(), name, category };
        await db.exercises.add(exercise);
        // New custom Exercises are pinned so they appear in the default picker list.
        await db.exercisePreferences.add({ ...syncMeta(), exerciseId: exercise.id, pinned: true });
        return toExercise(exercise);
      });
    },

    async archiveCustomExercise(exerciseId) {
      // Built-ins are read-only — they never reach the table, but guard anyway.
      if (getExercise(exerciseId)) throw new Error('Built-in exercises cannot be archived');
      const existing = await db.exercises.get(exerciseId);
      if (!existing || existing.deletedAt !== null) return; // unknown / already archived — no-op
      const ts = now();
      // Soft delete only the Exercise row; the pin preference is left as-is.
      await db.exercises.update(exerciseId, { deletedAt: ts, updatedAt: ts });
    },

    async getReferences(exerciseId) {
      // Shipped come from the Built-in's read-only definition (customs/unknowns
      // resolve to none); the user's come from their preference for this id.
      const shipped = getExercise(exerciseId)?.references ?? [];
      const user = (await getPreference(exerciseId))?.references ?? [];
      return [
        ...shipped.map((r): ResolvedReference => ({
          source: 'shipped',
          url: r.url,
          label: r.label,
        })),
        ...user.map((r): ResolvedReference => ({
          source: 'user',
          id: r.id,
          url: r.url,
          label: r.label,
        })),
      ];
    },

    async addReference(exerciseId, input) {
      // Re-validate at the repository boundary: http(s) URL + optional label.
      const { url, label } = referenceInputSchema.parse(input);
      const reference: UserReference = { id: newId(), url, label };
      await db.transaction('rw', db.exercisePreferences, async () => {
        const existing = await getPreference(exerciseId);
        if (existing) {
          // Append to the live row, leaving `pinned` (and the other refs) intact.
          const references = [...(existing.references ?? []), reference];
          await db.exercisePreferences.update(existing.id, { references, updatedAt: now() });
          return;
        }
        // No preference yet: create one (unpinned) carrying just this reference.
        await db.exercisePreferences.add({
          ...syncMeta(),
          exerciseId,
          pinned: false,
          references: [reference],
        });
      });
    },

    async removeReference(exerciseId, referenceId) {
      await db.transaction('rw', db.exercisePreferences, async () => {
        const existing = await getPreference(exerciseId);
        if (!existing?.references) return;
        const references = existing.references.filter((r) => r.id !== referenceId);
        if (references.length === existing.references.length) return; // id not found — no-op
        await db.exercisePreferences.update(existing.id, { references, updatedAt: now() });
      });
    },
  };
}

/** App-wide repository over the singleton Dexie database. */
export const exerciseRepository = createExerciseRepository(appDb);
