import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { HitTheJimDB } from '#/db/schema.ts';
import { BackupValidationError } from '#/domain/backup.ts';
import type { RestTimerPreferences } from '#/domain/rest-timer.ts';

import { createBackupRepository, type BackupRepository } from './backup-repository.ts';
import { createExerciseRepository } from './exercise-repository.ts';
import { createWorkoutRepository } from './workout-repository.ts';

let dbCounter = 0;

function createIsolatedDb(): HitTheJimDB {
  dbCounter += 1;
  return new HitTheJimDB(`hit-the-jim-backup-test-${dbCounter}`);
}

describe('BackupRepository', () => {
  let sourceDb: HitTheJimDB;
  let targetDb: HitTheJimDB;
  let sourcePrefs: RestTimerPreferences;
  let targetPrefs: RestTimerPreferences;
  let sourceBackupRepo: BackupRepository;
  let targetBackupRepo: BackupRepository;

  beforeEach(() => {
    sourceDb = createIsolatedDb();
    targetDb = createIsolatedDb();
    sourcePrefs = { chimeEnabled: false, wakeLockEnabled: true };
    targetPrefs = { chimeEnabled: true, wakeLockEnabled: false };
    sourceBackupRepo = createBackupRepository(sourceDb, {
      loadRestTimerPreferences: () => sourcePrefs,
      saveRestTimerPreferences: (next) => {
        sourcePrefs = next;
      },
    });
    targetBackupRepo = createBackupRepository(targetDb, {
      loadRestTimerPreferences: () => targetPrefs,
      saveRestTimerPreferences: (next) => {
        targetPrefs = next;
      },
    });
  });

  afterEach(async () => {
    sourceDb.close();
    targetDb.close();
    await sourceDb.delete();
    await targetDb.delete();
  });

  it('round-trips workouts, sets, custom & archived exercises, preferences, and rest-timer prefs', async () => {
    const workouts = createWorkoutRepository(sourceDb);
    const exercises = createExerciseRepository(sourceDb);

    // Create two custom exercises, archive one after logging it so we verify tombstones survive.
    const liveCustom = await exercises.createCustomExercise({
      name: 'Belt Squat',
      category: 'legs',
    });
    const archivedCustom = await exercises.createCustomExercise({
      name: 'Old Cable Press',
      category: 'chest',
    });
    await exercises.addReference('builtin:barbell-back-squat', {
      url: 'https://example.com/squat-cues',
      label: 'Cues',
    });
    await exercises.setPinned('builtin:barbell-back-squat', true);

    // Finished workout using archived custom exercise + built-in exercise.
    const finishedWorkout = await workouts.startWorkout();
    await workouts.updateWorkoutNote(finishedWorkout.id, 'Solid PR day');
    const block1 = await workouts.addBlock(finishedWorkout.id, archivedCustom.id);
    await workouts.addSet(block1.id, { weight: 45, reps: 10 });
    await workouts.finishWorkout(finishedWorkout.id);
    await exercises.archiveCustomExercise(archivedCustom.id);

    // In-progress workout using live custom exercise.
    const activeWorkout = await workouts.startWorkout();
    const block2 = await workouts.addBlock(activeWorkout.id, liveCustom.id);
    await workouts.addSet(block2.id, { weight: 120, reps: 8 });

    expect(await sourceBackupRepo.hasAnyLocalData()).toBe(true);
    expect(await targetBackupRepo.hasAnyLocalData()).toBe(false);

    const backup = await sourceBackupRepo.exportBackup();
    await targetBackupRepo.importBackup(backup);

    expect(await targetBackupRepo.hasAnyLocalData()).toBe(true);
    expect(targetPrefs).toEqual(sourcePrefs);

    const targetWorkouts = createWorkoutRepository(targetDb);
    const targetExercises = createExerciseRepository(targetDb);

    // In-progress workout restored.
    const restoredActive = await targetWorkouts.getActiveWorkout();
    expect(restoredActive?.id).toBe(activeWorkout.id);

    // Finished workout resolves archived custom exercise name from retained tombstone.
    const restoredFinished = await targetWorkouts.getWorkoutView(finishedWorkout.id);
    expect(restoredFinished?.workout.note).toBe('Solid PR day');
    expect(restoredFinished?.blocks[0]?.exercise?.name).toBe('Old Cable Press');
    expect(restoredFinished?.blocks[0]?.sets).toHaveLength(1);

    // Picker catalog includes live custom exercise and excludes archived custom exercise.
    const catalog = await targetExercises.listExercises();
    expect(catalog.some((item) => item.exercise.id === liveCustom.id && item.pinned)).toBe(true);
    expect(catalog.some((item) => item.exercise.id === archivedCustom.id)).toBe(false);

    // User reference restored.
    const refs = await targetExercises.getReferences('builtin:barbell-back-squat');
    expect(refs.some((ref) => ref.source === 'user' && ref.label === 'Cues')).toBe(true);
  });

  it('replaces all existing local data on import', async () => {
    const sourceWorkouts = createWorkoutRepository(sourceDb);
    const sourceWorkout = await sourceWorkouts.startWorkout();
    await sourceWorkouts.finishWorkout(sourceWorkout.id);

    const targetWorkouts = createWorkoutRepository(targetDb);
    const oldWorkout = await targetWorkouts.startWorkout();
    await targetWorkouts.finishWorkout(oldWorkout.id);

    const backup = await sourceBackupRepo.exportBackup();
    await targetBackupRepo.importBackup(backup);

    const finished = await targetWorkouts.listFinishedWorkouts();
    expect(finished.map((item) => item.workout.id)).toEqual([sourceWorkout.id]);
    expect(await targetWorkouts.getWorkoutView(oldWorkout.id)).toBeUndefined();
  });

  it('leaves existing data untouched if import validation fails', async () => {
    const targetWorkouts = createWorkoutRepository(targetDb);
    const existing = await targetWorkouts.startWorkout();

    await expect(targetBackupRepo.importBackup({ format: 'wrong' } as never)).rejects.toThrow(
      BackupValidationError,
    );

    expect((await targetWorkouts.getActiveWorkout())?.id).toBe(existing.id);
  });
});
