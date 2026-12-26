import { db as appDb, type HitTheJimDB } from '#/db/schema.ts';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  validateBackup,
  type HitTheJimBackup,
} from '#/domain/backup.ts';
import { now } from '#/domain/clock.ts';
import {
  loadRestTimerPreferences,
  saveRestTimerPreferences,
  type RestTimerPreferences,
} from '#/domain/rest-timer.ts';

export interface BackupRepositoryOptions {
  loadRestTimerPreferences?: () => RestTimerPreferences;
  saveRestTimerPreferences?: (prefs: RestTimerPreferences) => void;
}

/**
 * Backup/restore repository — the sole boundary that reads or replaces all
 * Dexie tables wholesale (ADR 0001). Exports include tombstoned rows so
 * archived custom exercises keep resolving in past workouts and sync metadata
 * stays intact across device/PWA reinstalls.
 */
export interface BackupRepository {
  /** Snapshot all Dexie tables (including tombstones) plus rest-timer preferences. */
  exportBackup(): Promise<HitTheJimBackup>;
  /**
   * Atomically replace all local Dexie tables with the validated backup snapshot,
   * and restore rest-timer preferences when present.
   */
  importBackup(backup: HitTheJimBackup): Promise<void>;
  /** Whether this instance already contains any stored data that import would replace. */
  hasAnyLocalData(): Promise<boolean>;
}

export function createBackupRepository(
  db: HitTheJimDB,
  options: BackupRepositoryOptions = {},
): BackupRepository {
  const loadPrefs = options.loadRestTimerPreferences ?? loadRestTimerPreferences;
  const savePrefs = options.saveRestTimerPreferences ?? saveRestTimerPreferences;

  return {
    async exportBackup() {
      const data = await db.transaction(
        'r',
        [db.workouts, db.blocks, db.sets, db.exercisePreferences, db.exercises],
        async () => {
          const [workouts, blocks, sets, exercisePreferences, exercises] = await Promise.all([
            db.workouts.toArray(),
            db.blocks.toArray(),
            db.sets.toArray(),
            db.exercisePreferences.toArray(),
            db.exercises.toArray(),
          ]);
          return { workouts, blocks, sets, exercisePreferences, exercises };
        },
      );

      return {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: new Date(now()).toISOString(),
        data,
        restTimerPreferences: loadPrefs(),
      };
    },

    async importBackup(input) {
      const backup = validateBackup(input);

      await db.transaction(
        'rw',
        [db.workouts, db.blocks, db.sets, db.exercisePreferences, db.exercises],
        async () => {
          await Promise.all([
            db.workouts.clear(),
            db.blocks.clear(),
            db.sets.clear(),
            db.exercisePreferences.clear(),
            db.exercises.clear(),
          ]);

          await Promise.all([
            backup.data.workouts.length > 0
              ? db.workouts.bulkAdd(backup.data.workouts)
              : Promise.resolve(),
            backup.data.blocks.length > 0
              ? db.blocks.bulkAdd(backup.data.blocks)
              : Promise.resolve(),
            backup.data.sets.length > 0 ? db.sets.bulkAdd(backup.data.sets) : Promise.resolve(),
            backup.data.exercisePreferences.length > 0
              ? db.exercisePreferences.bulkAdd(backup.data.exercisePreferences)
              : Promise.resolve(),
            backup.data.exercises.length > 0
              ? db.exercises.bulkAdd(backup.data.exercises)
              : Promise.resolve(),
          ]);
        },
      );

      if (backup.restTimerPreferences) {
        savePrefs(backup.restTimerPreferences);
      }
    },

    async hasAnyLocalData() {
      const counts = await db.transaction(
        'r',
        [db.workouts, db.blocks, db.sets, db.exercisePreferences, db.exercises],
        async () =>
          Promise.all([
            db.workouts.count(),
            db.blocks.count(),
            db.sets.count(),
            db.exercisePreferences.count(),
            db.exercises.count(),
          ]),
      );
      return counts.some((count) => count > 0);
    },
  };
}

/** App-wide backup repository over the singleton Dexie database. */
export const backupRepository = createBackupRepository(appDb);
