import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { HitTheJimDB } from '#/db/schema.ts';
import { BUILTIN_EXERCISES } from '#/domain/exercises.ts';
import { CATEGORIES, type Category } from '#/domain/types.ts';

import {
  createExerciseRepository,
  DuplicateExerciseNameError,
  type ExerciseListItem,
  type ExerciseRepository,
  filterCatalog,
  resolveExercises,
} from './exercise-repository.ts';

const SQUAT = 'builtin:barbell-back-squat';
const BENCH = 'builtin:barbell-bench-press';

let dbCounter = 0;
let dbName: string;
let db: HitTheJimDB;
let repo: ExerciseRepository;

beforeEach(() => {
  // A fresh, uniquely-named IndexedDB per test for full isolation.
  dbCounter += 1;
  dbName = `hit-the-jim-exercise-test-${dbCounter}`;
  db = new HitTheJimDB(dbName);
  repo = createExerciseRepository(db);
});

afterEach(async () => {
  db.close();
  await db.delete();
});

/** UUID v7 has the version nibble '7' at index 14 of the canonical string. */
function expectUuidV7(id: string): void {
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
}

function sortedByName(names: string[]): string[] {
  return [...names].sort((a, b) => a.localeCompare(b));
}

describe('ExerciseRepository', () => {
  it('lists the whole catalog, all unpinned by default, alphabetical by name', async () => {
    const list = await repo.listExercises();
    expect(list).toHaveLength(BUILTIN_EXERCISES.length);
    expect(list.every((it) => !it.pinned)).toBe(true);
    const names = list.map((it) => it.exercise.name);
    expect(names).toEqual(sortedByName(names));
  });

  it('pins an Exercise: persists via ExercisePreference keyed by exerciseId with sync meta', async () => {
    await repo.setPinned(SQUAT, true);

    // Exactly one preference row, keyed by exerciseId, carrying sync-ready fields.
    const prefs = await db.exercisePreferences.toArray();
    expect(prefs).toHaveLength(1);
    const pref = prefs[0]!;
    expect(pref.exerciseId).toBe(SQUAT);
    expect(pref.pinned).toBe(true);
    expectUuidV7(pref.id);
    expect(pref.createdAt).toBeGreaterThan(0);
    expect(pref.updatedAt).toBeGreaterThanOrEqual(pref.createdAt);
    expect(pref.deletedAt).toBeNull();

    // The list reflects the pin.
    const item = (await repo.listExercises()).find((it) => it.exercise.id === SQUAT);
    expect(item?.pinned).toBe(true);
  });

  it('unpins by flipping pinned:false and keeps the row (no tombstone)', async () => {
    await repo.setPinned(SQUAT, true);
    await repo.setPinned(SQUAT, false);

    // The same single row, flipped — not a second row, not soft-deleted.
    const prefs = await db.exercisePreferences.toArray();
    expect(prefs).toHaveLength(1);
    expect(prefs[0]!.pinned).toBe(false);
    expect(prefs[0]!.deletedAt).toBeNull();

    const item = (await repo.listExercises()).find((it) => it.exercise.id === SQUAT);
    expect(item?.pinned).toBe(false);
  });

  it('toggling pin is a single upsert — never duplicates the preference row', async () => {
    await repo.setPinned(SQUAT, true);
    await repo.setPinned(SQUAT, false);
    await repo.setPinned(SQUAT, true);

    const prefs = await db.exercisePreferences.where('exerciseId').equals(SQUAT).toArray();
    expect(prefs).toHaveLength(1);
    expect(prefs[0]!.pinned).toBe(true);
  });

  it('refreshes updatedAt on unpin (last-write-wins material for sync)', async () => {
    await repo.setPinned(SQUAT, true);
    const id = (await db.exercisePreferences.toArray())[0]!.id;
    // Backdate updatedAt, then assert the unpin stamps a fresh one.
    await db.exercisePreferences.update(id, { updatedAt: 1 });

    await repo.setPinned(SQUAT, false);
    expect((await db.exercisePreferences.get(id))!.updatedAt).toBeGreaterThan(1);
  });

  it('orders pinned Exercises first, then the rest, each block alphabetical', async () => {
    await repo.setPinned(BENCH, true);
    await repo.setPinned(SQUAT, true);

    const list = await repo.listExercises();
    const pinnedNames = list.filter((it) => it.pinned).map((it) => it.exercise.name);
    const restNames = list.filter((it) => !it.pinned).map((it) => it.exercise.name);

    // The pinned pair leads the whole list.
    expect(list.slice(0, 2).every((it) => it.pinned)).toBe(true);
    expect(list.slice(2).every((it) => !it.pinned)).toBe(true);
    // Each block is alphabetical; Barbell Back Squat sorts before Barbell Bench Press.
    expect(pinnedNames).toEqual(['Barbell Back Squat', 'Barbell Bench Press']);
    expect(restNames).toEqual(sortedByName(restNames));
  });

  it('persists pins across a reload (a new repo over the same database)', async () => {
    await repo.setPinned(SQUAT, true);

    // Simulate a reload: a brand-new repo + Dexie handle over the same database.
    const reloadedDb = new HitTheJimDB(dbName);
    const reloaded = createExerciseRepository(reloadedDb);
    try {
      const item = (await reloaded.listExercises()).find((it) => it.exercise.id === SQUAT);
      expect(item?.pinned).toBe(true);
    } finally {
      reloadedDb.close();
    }
  });

  it('flags built-ins as non-custom in the list', async () => {
    const list = await repo.listExercises();
    expect(list.every((it) => !it.custom)).toBe(true);
  });
});

describe('ExerciseRepository — custom exercises (slice 06)', () => {
  it('creates a custom exercise: UUID id, persisted with sync meta, and born pinned', async () => {
    const created = await repo.createCustomExercise({ name: 'Hack Squat', category: 'legs' });
    expectUuidV7(created.id);
    expect(created).toEqual({ id: created.id, name: 'Hack Squat', category: 'legs' });

    // Persisted as a single CustomExercise row carrying the sync-ready fields.
    const rows = await db.exercises.toArray();
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.name).toBe('Hack Squat');
    expect(row.category).toBe('legs');
    expectUuidV7(row.id);
    expect(row.createdAt).toBeGreaterThan(0);
    expect(row.updatedAt).toBeGreaterThanOrEqual(row.createdAt);
    expect(row.deletedAt).toBeNull();

    // Born pinned: exactly one pinned preference, keyed by the new id.
    const prefs = await db.exercisePreferences.where('exerciseId').equals(created.id).toArray();
    expect(prefs).toHaveLength(1);
    expect(prefs[0]!.pinned).toBe(true);
    expect(prefs[0]!.deletedAt).toBeNull();
  });

  it('makes a new custom immediately selectable: in the list, custom and pinned', async () => {
    const created = await repo.createCustomExercise({ name: 'Hack Squat' });
    const item = (await repo.listExercises()).find((it) => it.exercise.id === created.id);
    expect(item).toBeDefined();
    expect(item!.custom).toBe(true);
    expect(item!.pinned).toBe(true);
    expect(item!.exercise.category).toBeUndefined();
  });

  it('trims the name and requires it to be non-empty', async () => {
    const created = await repo.createCustomExercise({ name: '  Hack Squat  ' });
    expect(created.name).toBe('Hack Squat');
    await expect(repo.createCustomExercise({ name: '   ' })).rejects.toThrow();
    // Only the one valid row exists.
    expect(await db.exercises.count()).toBe(1);
  });

  it('rejects a name that case-insensitively matches a built-in', async () => {
    await expect(repo.createCustomExercise({ name: 'barbell back squat' })).rejects.toThrow(
      DuplicateExerciseNameError,
    );
    expect(await db.exercises.count()).toBe(0);
  });

  it('rejects a name that case-insensitively matches a live custom', async () => {
    await repo.createCustomExercise({ name: 'Hack Squat' });
    await expect(repo.createCustomExercise({ name: 'hack squat' })).rejects.toThrow(
      DuplicateExerciseNameError,
    );
    expect(await db.exercises.count()).toBe(1);
  });

  it('frees an archived name for reuse (a new row, not a revival)', async () => {
    const first = await repo.createCustomExercise({ name: 'Hack Squat' });
    await repo.archiveCustomExercise(first.id);

    const second = await repo.createCustomExercise({ name: 'Hack Squat' });
    expect(second.id).not.toBe(first.id);
    expect(await db.exercises.count()).toBe(2); // archived row retained + the new one
  });

  it('archives a custom: gone from the list but still resolvable, preference untouched', async () => {
    const created = await repo.createCustomExercise({ name: 'Hack Squat', category: 'legs' });
    await repo.archiveCustomExercise(created.id);

    // Absent from the picker's live catalog.
    const list = await repo.listExercises();
    expect(list.some((it) => it.exercise.id === created.id)).toBe(false);

    // Row retained and tombstoned; still resolves its name for history.
    const row = await db.exercises.get(created.id);
    expect(row!.deletedAt).not.toBeNull();
    const resolved = await resolveExercises(db, [created.id]);
    expect(resolved.get(created.id)?.name).toBe('Hack Squat');

    // The pin preference is left as-is (decided: archive doesn't touch it).
    const prefs = await db.exercisePreferences.where('exerciseId').equals(created.id).toArray();
    expect(prefs).toHaveLength(1);
    expect(prefs[0]!.deletedAt).toBeNull();
  });

  it('archiving an unknown / already-archived custom is a no-op', async () => {
    await expect(repo.archiveCustomExercise('does-not-exist')).resolves.toBeUndefined();
    const created = await repo.createCustomExercise({ name: 'Hack Squat' });
    await repo.archiveCustomExercise(created.id);
    const before = await db.exercises.get(created.id);
    await repo.archiveCustomExercise(created.id); // second time: no change
    const after = await db.exercises.get(created.id);
    expect(after!.deletedAt).toBe(before!.deletedAt);
  });

  it('refuses to archive a built-in exercise', async () => {
    await expect(repo.archiveCustomExercise(SQUAT)).rejects.toThrow();
  });
});

describe('resolveExercises (slice 06)', () => {
  it('resolves built-ins from code, live + archived customs from the table, drops unknowns', async () => {
    const live = await repo.createCustomExercise({ name: 'Hack Squat' });
    const gone = await repo.createCustomExercise({ name: 'Sissy Squat' });
    await repo.archiveCustomExercise(gone.id);

    const resolved = await resolveExercises(db, [SQUAT, live.id, gone.id, 'unknown-id']);
    expect(resolved.get(SQUAT)?.name).toBe('Barbell Back Squat');
    expect(resolved.get(live.id)?.name).toBe('Hack Squat');
    // Archived customs still resolve — history outlives the picker.
    expect(resolved.get(gone.id)?.name).toBe('Sissy Squat');
    expect(resolved.has('unknown-id')).toBe(false);
  });
});

describe('ExerciseRepository — references (slice 07)', () => {
  // The flagship lifts ship curated references; a dumbbell movement ships none.
  const squatShipped = BUILTIN_EXERCISES.find((e) => e.id === SQUAT)!.references ?? [];
  const NO_SHIPPED = BUILTIN_EXERCISES.find((e) => e.id === 'builtin:dumbbell-row')!.id;

  it('the seeded flagship built-in ships at least one curated reference', () => {
    expect(squatShipped.length).toBeGreaterThan(0);
  });

  it('surfaces a built-in’s shipped references (read-only, no id) when the user has none', async () => {
    const refs = await repo.getReferences(SQUAT);
    expect(refs).toHaveLength(squatShipped.length);
    expect(refs.every((r) => r.source === 'shipped')).toBe(true);
    expect(refs.map((r) => r.url)).toEqual([...squatShipped.map((r) => r.url)]);
    // Shipped entries carry no id — they can't be individually removed.
    expect(refs.every((r) => !('id' in r))).toBe(true);
  });

  it('is empty for a built-in with no shipped references and no user references', async () => {
    expect(await repo.getReferences(NO_SHIPPED)).toEqual([]);
  });

  it('adds a user reference: an unpinned preference with sync meta, the ref carrying a UUID id', async () => {
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/row', label: 'Row cue' });

    const prefs = await db.exercisePreferences.where('exerciseId').equals(NO_SHIPPED).toArray();
    expect(prefs).toHaveLength(1);
    const pref = prefs[0]!;
    expectUuidV7(pref.id);
    expect(pref.pinned).toBe(false); // attaching a reference never pins
    expect(pref.deletedAt).toBeNull();
    expect(pref.references).toHaveLength(1);
    const ref = pref.references![0]!;
    expectUuidV7(ref.id);
    expect(ref.url).toBe('https://example.com/row');
    expect(ref.label).toBe('Row cue');

    const resolved = await repo.getReferences(NO_SHIPPED);
    expect(resolved).toEqual([
      { source: 'user', id: ref.id, url: 'https://example.com/row', label: 'Row cue' },
    ]);
  });

  it('appends references in insertion order, each with a distinct id', async () => {
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/a' });
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/b' });

    const refs = await repo.getReferences(NO_SHIPPED);
    expect(refs.map((r) => r.url)).toEqual(['https://example.com/a', 'https://example.com/b']);
    const ids = refs.map((r) => (r.source === 'user' ? r.id : ''));
    expect(new Set(ids).size).toBe(2);
  });

  it('appends onto an existing pinned preference without unpinning or duplicating the row', async () => {
    await repo.setPinned(NO_SHIPPED, true);
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/row' });

    const prefs = await db.exercisePreferences.where('exerciseId').equals(NO_SHIPPED).toArray();
    expect(prefs).toHaveLength(1);
    expect(prefs[0]!.pinned).toBe(true);
    expect(prefs[0]!.references).toHaveLength(1);
  });

  it('refreshes updatedAt on add (last-write-wins material for sync)', async () => {
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/a' });
    const id = (await db.exercisePreferences.where('exerciseId').equals(NO_SHIPPED).toArray())[0]!
      .id;
    await db.exercisePreferences.update(id, { updatedAt: 1 });

    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/b' });
    expect((await db.exercisePreferences.get(id))!.updatedAt).toBeGreaterThan(1);
  });

  it('removes one of the user’s references by id and keeps the rest', async () => {
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/a' });
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/b' });
    const a = (await repo.getReferences(NO_SHIPPED)).find(
      (r) => r.url === 'https://example.com/a',
    )!;

    await repo.removeReference(NO_SHIPPED, a.source === 'user' ? a.id : '');
    const after = await repo.getReferences(NO_SHIPPED);
    expect(after.map((r) => r.url)).toEqual(['https://example.com/b']);
  });

  it('refreshes updatedAt on remove', async () => {
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/a' });
    const pref = (
      await db.exercisePreferences.where('exerciseId').equals(NO_SHIPPED).toArray()
    )[0]!;
    await db.exercisePreferences.update(pref.id, { updatedAt: 1 });

    await repo.removeReference(NO_SHIPPED, pref.references![0]!.id);
    expect((await db.exercisePreferences.get(pref.id))!.updatedAt).toBeGreaterThan(1);
  });

  it('is a no-op to remove an unknown id or when no preference exists', async () => {
    await expect(repo.removeReference(NO_SHIPPED, 'nope')).resolves.toBeUndefined(); // no pref yet
    await repo.addReference(NO_SHIPPED, { url: 'https://example.com/a' });
    await repo.removeReference(NO_SHIPPED, 'still-nope'); // unknown id
    expect(await repo.getReferences(NO_SHIPPED)).toHaveLength(1);
  });

  it('merges shipped references with the user’s own — shipped first', async () => {
    await repo.addReference(SQUAT, { url: 'https://example.com/my-squat', label: 'My cue' });
    const refs = await repo.getReferences(SQUAT);

    expect(refs).toHaveLength(squatShipped.length + 1);
    expect(refs.slice(0, squatShipped.length).every((r) => r.source === 'shipped')).toBe(true);
    expect(refs.at(-1)).toMatchObject({ source: 'user', url: 'https://example.com/my-squat' });
  });

  it('keeps shipped references after the user removes all of their own (read-only baseline)', async () => {
    await repo.addReference(SQUAT, { url: 'https://example.com/my-squat' });
    const mine = (await repo.getReferences(SQUAT)).find((r) => r.source === 'user')!;
    await repo.removeReference(SQUAT, mine.source === 'user' ? mine.id : '');

    const refs = await repo.getReferences(SQUAT);
    expect(refs).toHaveLength(squatShipped.length);
    expect(refs.every((r) => r.source === 'shipped')).toBe(true);
  });

  it('rejects a non-http(s) URL and writes nothing', async () => {
    await expect(repo.addReference(NO_SHIPPED, { url: 'javascript:alert(1)' })).rejects.toThrow();
    await expect(repo.addReference(NO_SHIPPED, { url: 'not a url' })).rejects.toThrow();
    expect(await db.exercisePreferences.count()).toBe(0);
  });

  it('resolves references for an archived custom (keyed by exerciseId, outlives the picker)', async () => {
    const custom = await repo.createCustomExercise({ name: 'Hack Squat' });
    await repo.addReference(custom.id, { url: 'https://example.com/hack' });
    await repo.archiveCustomExercise(custom.id);

    const refs = await repo.getReferences(custom.id);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({ source: 'user', url: 'https://example.com/hack' });
  });
});

describe('built-in catalog (slice 08)', () => {
  it('ships a full catalog of ~50–80 curated movements', () => {
    expect(BUILTIN_EXERCISES.length).toBeGreaterThanOrEqual(50);
    expect(BUILTIN_EXERCISES.length).toBeLessThanOrEqual(80);
  });

  it('gives every built-in a stable `builtin:` id, unique across the catalog', () => {
    const ids = BUILTIN_EXERCISES.map((e) => e.id);
    expect(ids.every((id) => id.startsWith('builtin:'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every built-in a category from the fixed set, covering all categories', () => {
    expect(BUILTIN_EXERCISES.every((e) => e.category !== undefined)).toBe(true);
    expect(BUILTIN_EXERCISES.every((e) => CATEGORIES.includes(e.category!))).toBe(true);
    // Every category has at least one movement, so every chip browses to something.
    for (const c of CATEGORIES) {
      expect(BUILTIN_EXERCISES.some((e) => e.category === c)).toBe(true);
    }
  });

  it('keeps the foundation ids stable — never regenerated or renamed', () => {
    // Ids shipped before slice 08. Past Blocks reference these, so the expanded
    // catalog must still carry every one of them (the stability guarantee).
    const foundationIds = [
      'builtin:barbell-back-squat',
      'builtin:barbell-deadlift',
      'builtin:barbell-bench-press',
      'builtin:barbell-overhead-press',
      'builtin:barbell-row',
      'builtin:dumbbell-bench-press',
      'builtin:dumbbell-row',
      'builtin:dumbbell-shoulder-press',
      'builtin:cable-lat-pulldown',
      'builtin:cable-tricep-pushdown',
      'builtin:machine-leg-press',
      'builtin:barbell-biceps-curl',
    ];
    const present = new Set(BUILTIN_EXERCISES.map((e) => e.id));
    for (const id of foundationIds) expect(present.has(id)).toBe(true);
  });

  it('loads the whole catalog through the repo — all unpinned, non-custom by default', async () => {
    const list = await repo.listExercises();
    expect(list).toHaveLength(BUILTIN_EXERCISES.length);
    expect(list.every((it) => !it.pinned && !it.custom)).toBe(true);
  });
});

describe('filterCatalog (slice 08)', () => {
  function item(name: string, category: Category | undefined, pinned: boolean): ExerciseListItem {
    return { exercise: { id: `id:${name}`, name, category }, pinned, custom: false };
  }

  // Pinned-first then alphabetical — the order listExercises hands the picker.
  const items: ExerciseListItem[] = [
    item('Barbell Bench Press', 'chest', true),
    item('Barbell Squat', 'legs', true),
    item('Cable Fly', 'chest', false),
    item('Leg Press', 'legs', false),
    item('Hammer Curl', 'arms', false),
    item('My Move', undefined, false), // an uncategorized custom-like row
  ];

  const names = (list: ExerciseListItem[]) => list.map((it) => it.exercise.name);

  it('shows only pinned Exercises by default (All chip + empty query)', () => {
    expect(names(filterCatalog(items, { category: null, query: '' }))).toEqual([
      'Barbell Bench Press',
      'Barbell Squat',
    ]);
  });

  it('opens the full catalog on a name search, preserving pinned-first order', () => {
    // 'press' hits a pinned (Bench Press) and an unpinned (Leg Press); pinned leads.
    expect(names(filterCatalog(items, { category: null, query: 'press' }))).toEqual([
      'Barbell Bench Press',
      'Leg Press',
    ]);
  });

  it('matches names case-insensitively and on substrings', () => {
    expect(names(filterCatalog(items, { category: null, query: 'CURL' }))).toEqual(['Hammer Curl']);
  });

  it('a category chip browses the whole category — pinned and unpinned, pinned-first', () => {
    expect(names(filterCatalog(items, { category: 'chest', query: '' }))).toEqual([
      'Barbell Bench Press',
      'Cable Fly',
    ]);
  });

  it('combines a category chip with a name query (logical AND)', () => {
    // Only the legs movement whose name contains 'press'.
    expect(names(filterCatalog(items, { category: 'legs', query: 'press' }))).toEqual([
      'Leg Press',
    ]);
  });

  it('hides an uncategorized row from every category chip, but reaches it via All + search', () => {
    expect(names(filterCatalog(items, { category: 'chest', query: 'move' }))).toEqual([]);
    expect(names(filterCatalog(items, { category: null, query: 'move' }))).toEqual(['My Move']);
  });

  it('returns nothing when neither a chip nor a query matches', () => {
    expect(filterCatalog(items, { category: 'core', query: '' })).toEqual([]);
    expect(filterCatalog(items, { category: null, query: 'zzz' })).toEqual([]);
  });
});
