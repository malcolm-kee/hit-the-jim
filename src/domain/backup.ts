import { z } from 'zod';

import { today } from './clock.ts';
import type { RestTimerPreferences } from './rest-timer.ts';
import {
  CATEGORIES,
  type Block,
  type CustomExercise,
  type ExercisePreference,
  type Workout,
  type WorkoutSet,
} from './types.ts';

export const BACKUP_FORMAT = 'hit-the-jim-backup' as const;
export const BACKUP_VERSION = 1 as const;

const syncMetaSchema = z.object({
  id: z.string().min(1),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
  deletedAt: z.number().finite().nullable(),
});

const workoutRecordSchema = syncMetaSchema.extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid workout date'),
  finishedAt: z.number().finite().nullable(),
  unit: z.enum(['kg', 'lb']),
  note: z.string().optional(),
});

const blockRecordSchema = syncMetaSchema.extend({
  workoutId: z.string().min(1),
  exerciseId: z.string().min(1),
  doneAt: z.number().finite().nullable().optional(),
  orderKey: z.string().min(1),
});

const setRecordSchema = syncMetaSchema.extend({
  blockId: z.string().min(1),
  weight: z.number().finite().positive(),
  reps: z.number().int().positive(),
  orderKey: z.string().min(1),
});

const httpUrlSchema = z.string().refine((value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}, 'Invalid http(s) URL');

const userReferenceRecordSchema = z.object({
  id: z.string().min(1),
  url: httpUrlSchema,
  label: z.string().optional(),
});

const exercisePreferenceRecordSchema = syncMetaSchema.extend({
  exerciseId: z.string().min(1),
  pinned: z.boolean(),
  references: z.array(userReferenceRecordSchema).optional(),
});

const customExerciseRecordSchema = syncMetaSchema.extend({
  name: z.string().trim().min(1),
  category: z.enum(CATEGORIES).optional(),
});

const restTimerPreferencesSchema = z.object({
  chimeEnabled: z.boolean(),
  wakeLockEnabled: z.boolean(),
});

export const backupDataSchema = z.object({
  workouts: z.array(workoutRecordSchema),
  blocks: z.array(blockRecordSchema),
  sets: z.array(setRecordSchema),
  exercisePreferences: z.array(exercisePreferenceRecordSchema),
  exercises: z.array(customExerciseRecordSchema),
});

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string().min(1),
  data: backupDataSchema,
  restTimerPreferences: restTimerPreferencesSchema.optional(),
});

export interface HitTheJimBackupData {
  workouts: Workout[];
  blocks: Block[];
  sets: WorkoutSet[];
  exercisePreferences: ExercisePreference[];
  exercises: CustomExercise[];
}

export interface HitTheJimBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: HitTheJimBackupData;
  restTimerPreferences?: RestTimerPreferences;
}

export interface BackupSummary {
  exportedAt: string;
  workoutCount: number;
  inProgressWorkoutCount: number;
  setCount: number;
  customExerciseCount: number;
  pinnedExerciseCount: number;
}

export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

function assertUniqueIds(tableName: string, rows: readonly { id: string }[]): Set<string> {
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) {
      throw new BackupValidationError(`Backup contains duplicate ${tableName} IDs.`);
    }
    seen.add(row.id);
  }
  return seen;
}

/**
 * Validates the shape and cross-table invariants of a backup payload.
 * Throws {@link BackupValidationError} with a user-friendly message on failure.
 */
export function validateBackup(input: unknown): HitTheJimBackup {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const candidate = input as Record<string, unknown>;
    if (candidate.format !== BACKUP_FORMAT) {
      throw new BackupValidationError('This file is not a Hit the Jim backup.');
    }
    if (typeof candidate.version === 'number' && candidate.version > BACKUP_VERSION) {
      throw new BackupValidationError('This backup was created by a newer version of Hit the Jim.');
    }
    if (candidate.version !== BACKUP_VERSION) {
      throw new BackupValidationError('This backup version is not supported.');
    }
  } else {
    throw new BackupValidationError('This file is not a Hit the Jim backup.');
  }

  const parsed = backupSchema.safeParse(input);
  if (!parsed.success) {
    throw new BackupValidationError('This backup file is damaged or has an invalid format.');
  }

  const backup: HitTheJimBackup = parsed.data;
  const workoutIds = assertUniqueIds('workout', backup.data.workouts);
  const blockIds = assertUniqueIds('block', backup.data.blocks);
  assertUniqueIds('set', backup.data.sets);
  assertUniqueIds('exercise preference', backup.data.exercisePreferences);
  assertUniqueIds('custom exercise', backup.data.exercises);

  const liveInProgressWorkouts = backup.data.workouts.filter(
    (w) => w.deletedAt === null && w.finishedAt === null,
  );
  if (liveInProgressWorkouts.length > 1) {
    throw new BackupValidationError('Backup contains more than one in-progress workout.');
  }

  for (const block of backup.data.blocks) {
    if (!workoutIds.has(block.workoutId)) {
      throw new BackupValidationError('Backup contains a block referencing a missing workout.');
    }
  }

  for (const set of backup.data.sets) {
    if (!blockIds.has(set.blockId)) {
      throw new BackupValidationError('Backup contains a set referencing a missing block.');
    }
  }

  return backup;
}

/** Parse and validate a raw JSON backup string. */
export function parseBackupJson(raw: string): HitTheJimBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BackupValidationError('Could not read file — it is not valid JSON.');
  }
  return validateBackup(parsed);
}

/** Human-facing summary of the live (non-tombstoned) data inside a backup. */
export function summarizeBackup(backup: HitTheJimBackup): BackupSummary {
  const liveWorkouts = backup.data.workouts.filter((w) => w.deletedAt === null);
  const liveWorkoutIds = new Set(liveWorkouts.map((w) => w.id));

  const liveBlocks = backup.data.blocks.filter(
    (b) => b.deletedAt === null && liveWorkoutIds.has(b.workoutId),
  );
  const liveBlockIds = new Set(liveBlocks.map((b) => b.id));

  const liveSets = backup.data.sets.filter(
    (s) => s.deletedAt === null && liveBlockIds.has(s.blockId),
  );

  const liveCustomExercises = backup.data.exercises.filter((e) => e.deletedAt === null);
  const pinnedExercises = backup.data.exercisePreferences.filter(
    (p) => p.deletedAt === null && p.pinned,
  );

  return {
    exportedAt: backup.exportedAt,
    workoutCount: liveWorkouts.length,
    inProgressWorkoutCount: liveWorkouts.filter((w) => w.finishedAt === null).length,
    setCount: liveSets.length,
    customExerciseCount: liveCustomExercises.length,
    pinnedExerciseCount: pinnedExercises.length,
  };
}

export function buildBackupFilename(date = today()): string {
  return `hit-the-jim-backup-${date}.json`;
}
