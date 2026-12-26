import { afterEach, describe, expect, it, vi } from 'vitest';

import { BACKUP_FORMAT, BACKUP_VERSION, type HitTheJimBackup } from '#/domain/backup.ts';

import { deliverBackupFile } from './backup-transfer.ts';

const SAMPLE_BACKUP: HitTheJimBackup = {
  format: BACKUP_FORMAT,
  version: BACKUP_VERSION,
  exportedAt: '2026-12-26T07:26:02.000Z',
  data: {
    workouts: [],
    blocks: [],
    sets: [],
    exercisePreferences: [],
    exercises: [],
  },
};

function stubNavigatorShare(
  share: ((data: ShareData) => Promise<void>) | undefined,
  canShare: ((data: ShareData) => boolean) | undefined,
) {
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: share,
  });
  Object.defineProperty(navigator, 'canShare', {
    configurable: true,
    value: canShare,
  });
}

describe('deliverBackupFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    stubNavigatorShare(undefined, undefined);
  });

  it('uses navigator.share when file sharing is supported', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    stubNavigatorShare(share, canShare);

    const outcome = await deliverBackupFile(SAMPLE_BACKUP, 'hit-the-jim-backup-2026-12-26.json');

    expect(outcome).toBe('shared');
    expect(canShare).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledTimes(1);
    const sharedFiles = (share.mock.calls[0]?.[0] as ShareData | undefined)?.files;
    expect(sharedFiles).toHaveLength(1);
    expect(sharedFiles?.[0]?.name).toBe('hit-the-jim-backup-2026-12-26.json');
  });

  it('returns cancelled without triggering download when user dismisses the share sheet', async () => {
    const abortError = new DOMException('Share cancelled', 'AbortError');
    const share = vi.fn().mockRejectedValue(abortError);
    const canShare = vi.fn().mockReturnValue(true);
    stubNavigatorShare(share, canShare);
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');

    const outcome = await deliverBackupFile(SAMPLE_BACKUP, 'hit-the-jim-backup-2026-12-26.json');

    expect(outcome).toBe('cancelled');
    expect(createObjectUrl).not.toHaveBeenCalled();
  });

  it('falls back to a JSON download when navigator.share fails with a non-abort error', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('Not allowed', 'NotAllowedError'));
    const canShare = vi.fn().mockReturnValue(true);
    stubNavigatorShare(share, canShare);

    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const outcome = await deliverBackupFile(SAMPLE_BACKUP, 'hit-the-jim-backup-2026-12-26.json');

    expect(outcome).toBe('downloaded');
    expect(createObjectUrl).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('triggers a JSON download when Web Share API is unavailable', async () => {
    stubNavigatorShare(undefined, undefined);
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const outcome = await deliverBackupFile(SAMPLE_BACKUP, 'hit-the-jim-backup-2026-12-26.json');

    expect(outcome).toBe('downloaded');
    expect(createObjectUrl).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});
