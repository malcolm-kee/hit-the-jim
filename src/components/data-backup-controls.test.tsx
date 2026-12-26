import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BACKUP_FORMAT, BACKUP_VERSION, type HitTheJimBackup } from '#/domain/backup.ts';
import type { BackupRepository } from '#/repositories/backup-repository.ts';

import { DataBackupControls } from './data-backup-controls.tsx';

function makeBackup(): HitTheJimBackup {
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
      exercisePreferences: [],
      exercises: [],
    },
  };
}

function makeMockRepo(overrides: Partial<BackupRepository> = {}): BackupRepository {
  return {
    exportBackup: vi.fn().mockResolvedValue(makeBackup()),
    importBackup: vi.fn().mockResolvedValue(undefined),
    hasAnyLocalData: vi.fn().mockResolvedValue(false),
    ...overrides,
  };
}

describe('DataBackupControls', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('exports data and displays confirmation feedback', async () => {
    const repo = makeMockRepo();
    const deliver = vi.fn().mockResolvedValue('shared' as const);

    render(<DataBackupControls repository={repo} onDeliverBackup={deliver} />);

    fireEvent.click(screen.getByRole('button', { name: /export data/i }));

    await waitFor(() => {
      expect(repo.exportBackup).toHaveBeenCalledTimes(1);
      expect(deliver).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status').textContent).toBe('Backup exported.');
    });
  });

  it('stays quiet when the user cancels the share sheet', async () => {
    const repo = makeMockRepo();
    const deliver = vi.fn().mockResolvedValue('cancelled' as const);

    render(<DataBackupControls repository={repo} onDeliverBackup={deliver} />);

    fireEvent.click(screen.getByRole('button', { name: /export data/i }));

    await waitFor(() => {
      expect(deliver).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a validation error for an invalid backup file without opening the dialog', async () => {
    const repo = makeMockRepo();
    const file = new File(['not-json'], 'bad.json', { type: 'application/json' });

    render(
      <DataBackupControls repository={repo} onReadFile={vi.fn().mockResolvedValue('not-json')} />,
    );

    const input = screen.getByLabelText('Import backup file');
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/not valid JSON/i);
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(repo.importBackup).not.toHaveBeenCalled();
  });

  it('shows a confirmation dialog with backup summary and imports on confirm', async () => {
    const backup = makeBackup();
    const repo = makeMockRepo({
      hasAnyLocalData: vi.fn().mockResolvedValue(true),
    });
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });

    render(
      <DataBackupControls
        repository={repo}
        onReadFile={vi.fn().mockResolvedValue(JSON.stringify(backup))}
      />,
    );

    fireEvent.change(screen.getByLabelText('Import backup file'), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(screen.getByRole('alertdialog')).toBeTruthy();
    });

    expect(screen.getByText(/replace all existing workouts/i)).toBeTruthy();
    expect(screen.getByText(/1 workout · 1 set/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /replace & import/i }));

    await waitFor(() => {
      expect(repo.importBackup).toHaveBeenCalledWith(backup);
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.getByRole('status').textContent).toBe('Backup imported.');
    });
  });

  it('uses non-destructive restore wording when the target device has no local data', async () => {
    const backup = makeBackup();
    const repo = makeMockRepo({
      hasAnyLocalData: vi.fn().mockResolvedValue(false),
    });
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });

    render(
      <DataBackupControls
        repository={repo}
        onReadFile={vi.fn().mockResolvedValue(JSON.stringify(backup))}
      />,
    );

    fireEvent.change(screen.getByLabelText('Import backup file'), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(screen.getByRole('alertdialog')).toBeTruthy();
    });

    expect(screen.getByText(/restore your workouts/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^import backup$/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    expect(repo.importBackup).not.toHaveBeenCalled();
  });
});
