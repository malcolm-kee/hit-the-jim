import { Download, Upload } from 'lucide-react';
import { type ChangeEvent, type MouseEvent, useEffect, useRef, useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog.tsx';
import { Button } from '#/components/ui/button.tsx';
import {
  BackupValidationError,
  type BackupSummary,
  type HitTheJimBackup,
  parseBackupJson,
  summarizeBackup,
} from '#/domain/backup.ts';
import {
  deliverBackupFile,
  type ExportDeliveryOutcome,
  readBackupFile,
} from '#/lib/backup-transfer.ts';
import { backupRepository, type BackupRepository } from '#/repositories/backup-repository.ts';

interface PendingImport {
  backup: HitTheJimBackup;
  summary: BackupSummary;
  hasExistingData: boolean;
}

interface StatusMessage {
  kind: 'info' | 'error';
  text: string;
}

interface DataBackupControlsProps {
  repository?: BackupRepository;
  onDeliverBackup?: (backup: HitTheJimBackup) => Promise<ExportDeliveryOutcome>;
  onReadFile?: (file: File) => Promise<string>;
}

const STATUS_CLEAR_MS = 4000;

function formatExportedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function DataBackupControls({
  repository = backupRepository,
  onDeliverBackup = deliverBackupFile,
  onReadFile = readBackupFile,
}: DataBackupControlsProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [status, setStatus] = useState<StatusMessage | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  function showStatus(next: StatusMessage) {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    setStatus(next);
    if (next.kind === 'info') {
      statusTimerRef.current = window.setTimeout(() => {
        setStatus(null);
        statusTimerRef.current = null;
      }, STATUS_CLEAR_MS);
    }
  }

  async function handleExport() {
    if (exporting || importing) return;
    setExporting(true);
    setStatus(null);
    try {
      const backup = await repository.exportBackup();
      const outcome = await onDeliverBackup(backup);
      if (outcome === 'shared') {
        showStatus({ kind: 'info', text: 'Backup exported.' });
      } else if (outcome === 'downloaded') {
        showStatus({ kind: 'info', text: 'Backup downloaded.' });
      }
    } catch {
      showStatus({ kind: 'error', text: 'Could not export backup.' });
    } finally {
      setExporting(false);
    }
  }

  function handleImportClick() {
    if (exporting || importing) return;
    setStatus(null);
    fileInputRef.current?.click();
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so selecting the same file again still triggers onChange.
    event.target.value = '';
    if (!file) return;

    try {
      const raw = await onReadFile(file);
      const backup = parseBackupJson(raw);
      const hasExistingData = await repository.hasAnyLocalData();
      setPendingImport({
        backup,
        summary: summarizeBackup(backup),
        hasExistingData,
      });
    } catch (error) {
      const message =
        error instanceof BackupValidationError
          ? error.message
          : 'Could not read the selected backup file.';
      showStatus({ kind: 'error', text: message });
    }
  }

  async function handleConfirmImport(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (!pendingImport || importing) return;
    setImporting(true);
    try {
      await repository.importBackup(pendingImport.backup);
      setPendingImport(null);
      showStatus({ kind: 'info', text: 'Backup imported.' });
    } catch (error) {
      setPendingImport(null);
      const message =
        error instanceof BackupValidationError
          ? error.message
          : 'Could not import backup. Your existing data was not changed.';
      showStatus({ kind: 'error', text: message });
    } finally {
      setImporting(false);
    }
  }

  const busy = exporting || importing;

  return (
    <footer className="mt-auto flex flex-col items-center gap-1.5 pt-4">
      <div className="flex items-center justify-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={busy}
          onClick={handleExport}
          className="h-8 px-2.5 text-xs font-medium text-muted-foreground/75 hover:bg-transparent hover:text-foreground"
        >
          <Download className="size-3" />
          {exporting ? 'Exporting…' : 'Export data'}
        </Button>

        <span aria-hidden="true" className="text-xs text-border">
          ·
        </span>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={busy}
          onClick={handleImportClick}
          className="h-8 px-2.5 text-xs font-medium text-muted-foreground/75 hover:bg-transparent hover:text-foreground"
        >
          <Upload className="size-3" />
          Import data
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Import backup file"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {status ? (
        <p
          role={status.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={
            status.kind === 'error'
              ? 'text-center text-xs text-destructive'
              : 'text-center text-xs text-muted-foreground'
          }
        >
          {status.text}
        </p>
      ) : null}

      <AlertDialog
        open={pendingImport !== null}
        onOpenChange={(open) => {
          if (!open && !importing) setPendingImport(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Import backup?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingImport?.hasExistingData
                ? 'This will replace all existing workouts, custom exercises, and preferences on this device.'
                : 'This will restore your workouts, custom exercises, and preferences to this device.'}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {pendingImport ? (
            <div className="rounded-lg border bg-muted/50 px-3.5 py-2.5 text-xs text-foreground">
              <p className="font-medium text-muted-foreground">
                Exported {formatExportedAt(pendingImport.summary.exportedAt)}
              </p>
              <p className="mt-1 tabular-nums">
                {pluralize(pendingImport.summary.workoutCount, 'workout')}
                {pendingImport.summary.inProgressWorkoutCount > 0
                  ? ` (${pendingImport.summary.inProgressWorkoutCount} in progress)`
                  : ''}
                {' · '}
                {pluralize(pendingImport.summary.setCount, 'set')}
                {pendingImport.summary.customExerciseCount > 0
                  ? ` · ${pluralize(pendingImport.summary.customExerciseCount, 'custom exercise')}`
                  : ''}
              </p>
            </div>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={importing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={importing}
              onClick={handleConfirmImport}
              className={
                pendingImport?.hasExistingData
                  ? 'bg-destructive text-white hover:bg-destructive/90'
                  : undefined
              }
            >
              {importing
                ? 'Importing…'
                : pendingImport?.hasExistingData
                  ? 'Replace & import'
                  : 'Import backup'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </footer>
  );
}
