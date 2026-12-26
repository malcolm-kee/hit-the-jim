import { describe, expect, it } from 'vitest';

import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  BackupValidationError,
  buildBackupFilename,
  type HitTheJimBackup,
  parseBackupJson,
  summarizeBackup,
  validateBackup,
} from './backup.ts';

function makeValidBackup(overrides: Partial<HitTheJimBackup> = {}): HitTheJimBackup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: '2026-12-26T07:26:02.000Z',
    data: {
      workouts: [
        {
          id: 'w-1',
          createdAt: 1000,
          updatedAt: 2000,
          deletedAt: null,
          date: '2026-12-25',
          finishedAt: 2000,
          unit: 'kg',
          note: 'Good session',
        },
      ],
      blocks: [
        {
          id: 'b-1',
          createdAt: 1100,
          updatedAt: 1100,
          deletedAt: null,
          workoutId: 'w-1',
          exerciseId: 'builtin:barbell-back-squat',
          doneAt: 2000,
          orderKey: 'a0',
        },
      ],
      sets: [
        {
          id: 's-1',
          createdAt: 1200,
          updatedAt: 1200,
          deletedAt: null,
          blockId: 'b-1',
          weight: 100,
          reps: 5,
          orderKey: 'a0',
        },
      ],
      exercisePreferences: [
        {
          id: 'p-1',
          createdAt: 1000,
          updatedAt: 1000,
          deletedAt: null,
          exerciseId: 'builtin:barbell-back-squat',
          pinned: true,
          references: [{ id: 'r-1', url: 'https://example.com/squat', label: 'Form' }],
        },
      ],
      exercises: [
        {
          id: 'e-1',
          createdAt: 1000,
          updatedAt: 1000,
          deletedAt: null,
          name: 'Zercher Squat',
          category: 'legs',
        },
      ],
    },
    restTimerPreferences: {
      chimeEnabled: true,
      wakeLockEnabled: false,
    },
    ...overrides,
  };
}

describe('backup domain validation & summary', () => {
  it('parses and validates a well-formed backup JSON string', () => {
    const backup = makeValidBackup();
    const parsed = parseBackupJson(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
  });

  it('rejects invalid JSON with a clear error', () => {
    expect(() => parseBackupJson('{not json')).toThrow(BackupValidationError);
    expect(() => parseBackupJson('{not json')).toThrow(/not valid JSON/i);
  });

  it('rejects non-Hit-the-Jim JSON and unsupported future versions', () => {
    expect(() => validateBackup({ foo: 'bar' })).toThrow(/not a Hit the Jim backup/i);
    expect(() =>
      validateBackup({
        ...makeValidBackup(),
        version: BACKUP_VERSION + 1,
      }),
    ).toThrow(/newer version/i);
  });

  it('rejects duplicate primary keys within a table', () => {
    const backup = makeValidBackup();
    backup.data.sets.push({ ...backup.data.sets[0]! });
    expect(() => validateBackup(backup)).toThrow(/duplicate set IDs/i);
  });

  it('rejects backups with more than one live in-progress workout', () => {
    const backup = makeValidBackup();
    backup.data.workouts = [
      {
        id: 'w-1',
        createdAt: 1000,
        updatedAt: 1000,
        deletedAt: null,
        date: '2026-12-25',
        finishedAt: null,
        unit: 'kg',
      },
      {
        id: 'w-2',
        createdAt: 2000,
        updatedAt: 2000,
        deletedAt: null,
        date: '2026-12-26',
        finishedAt: null,
        unit: 'kg',
      },
    ];
    expect(() => validateBackup(backup)).toThrow(/more than one in-progress workout/i);
  });

  it('allows a tombstoned in-progress workout alongside one live in-progress workout', () => {
    const backup = makeValidBackup();
    backup.data.workouts = [
      {
        id: 'w-1',
        createdAt: 1000,
        updatedAt: 1500,
        deletedAt: 1500,
        date: '2026-12-25',
        finishedAt: null,
        unit: 'kg',
      },
      {
        id: 'w-2',
        createdAt: 2000,
        updatedAt: 2000,
        deletedAt: null,
        date: '2026-12-26',
        finishedAt: null,
        unit: 'kg',
      },
    ];
    expect(validateBackup(backup).data.workouts).toHaveLength(2);
  });

  it('rejects blocks or sets referencing missing parent rows', () => {
    const orphanBlock = makeValidBackup();
    orphanBlock.data.blocks[0]!.workoutId = 'missing-workout';
    expect(() => validateBackup(orphanBlock)).toThrow(/missing workout/i);

    const orphanSet = makeValidBackup();
    orphanSet.data.sets[0]!.blockId = 'missing-block';
    expect(() => validateBackup(orphanSet)).toThrow(/missing block/i);
  });

  it('rejects non-http(s) reference URLs', () => {
    const backup = makeValidBackup();
    backup.data.exercisePreferences[0]!.references = [{ id: 'r-bad', url: 'javascript:alert(1)' }];
    expect(() => validateBackup(backup)).toThrow(BackupValidationError);
  });

  it('summarizes only live (non-tombstoned) records', () => {
    const backup = makeValidBackup();
    backup.data.workouts.push(
      {
        id: 'w-deleted',
        createdAt: 3000,
        updatedAt: 3100,
        deletedAt: 3100,
        date: '2026-12-24',
        finishedAt: 3050,
        unit: 'kg',
      },
      {
        id: 'w-active',
        createdAt: 4000,
        updatedAt: 4000,
        deletedAt: null,
        date: '2026-12-26',
        finishedAt: null,
        unit: 'lb',
      },
    );
    backup.data.blocks.push({
      id: 'b-deleted-parent',
      createdAt: 3010,
      updatedAt: 3010,
      deletedAt: null,
      workoutId: 'w-deleted',
      exerciseId: 'builtin:barbell-back-squat',
      orderKey: 'a0',
    });
    backup.data.sets.push({
      id: 's-under-deleted-workout',
      createdAt: 3020,
      updatedAt: 3020,
      deletedAt: null,
      blockId: 'b-deleted-parent',
      weight: 90,
      reps: 5,
      orderKey: 'a0',
    });
    backup.data.exercises.push({
      id: 'e-archived',
      createdAt: 1000,
      updatedAt: 1500,
      deletedAt: 1500,
      name: 'Old Custom Lift',
    });

    expect(summarizeBackup(backup)).toEqual({
      exportedAt: '2026-12-26T07:26:02.000Z',
      workoutCount: 2,
      inProgressWorkoutCount: 1,
      setCount: 1,
      customExerciseCount: 1,
      pinnedExerciseCount: 1,
    });
  });

  it('builds a dated JSON filename', () => {
    expect(buildBackupFilename('2026-12-26')).toBe('hit-the-jim-backup-2026-12-26.json');
  });
});
