import { buildBackupFilename, type HitTheJimBackup } from '#/domain/backup.ts';

export type ExportDeliveryOutcome = 'shared' | 'downloaded' | 'cancelled';

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name: unknown }).name === 'AbortError'
  );
}

/**
 * Deliver a backup JSON file to the user.
 *
 * Prefers the Web Share API with a File payload when supported (e.g. iOS
 * standalone PWA, where the native Share Sheet lets users Save to Files or
 * AirDrop cleanly), falling back to a standard blob `<a download>` everywhere
 * else or if `navigator.share` fails with a non-cancel error.
 */
export async function deliverBackupFile(
  backup: HitTheJimBackup,
  filename = buildBackupFilename(),
): Promise<ExportDeliveryOutcome> {
  const json = JSON.stringify(backup, null, 2);

  if (
    typeof File !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    const file = new File([json], filename, { type: 'application/json' });
    let canShareFile = false;
    try {
      canShareFile = navigator.canShare({ files: [file] });
    } catch {
      canShareFile = false;
    }

    if (canShareFile) {
      try {
        await navigator.share({ files: [file] });
        return 'shared';
      } catch (error) {
        if (isAbortError(error)) {
          return 'cancelled';
        }
        // Fall through to direct download on non-cancel failures (e.g. NotAllowedError).
      }
    }
  }

  triggerJsonDownload(json, filename);
  return 'downloaded';
}

function triggerJsonDownload(json: string, filename: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Delay revoking so Safari/WebKit finishes handing off the blob download.
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/** Read a user-selected File as UTF-8 text. */
export async function readBackupFile(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Could not read selected file.'));
    reader.readAsText(file);
  });
}
