import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { JimSurpriseModal } from '#/components/jim-surprise-modal.tsx';
import { LanguageSwitchLink } from '#/components/language-switch-link.tsx';
import { RestTimer } from '#/components/rest-timer.tsx';
import { ActivityBar } from '#/components/training-activity.tsx';
import { parseBackupJson } from '#/domain/backup.ts';
import { BUILTIN_EXERCISES, getExercise } from '#/domain/exercises.ts';
import { JIM_SURPRISES } from '#/domain/jim-surprises.ts';
import { selectHomeSubtitle } from '#/domain/jim-thoughts.ts';
import { formatSetSummary } from '#/domain/set-summary.ts';
import { formatWorkoutCount } from '#/domain/training-activity.ts';
import { setInputSchema } from '#/domain/validation.ts';
import {
  ALTERNATE_LOCALE_HEAD_LINKS,
  compareLocalizedStrings,
  getCategoryLabel,
} from '#/lib/locale.ts';
import { baseLocale, setLocale } from '#/paraglide/runtime.js';
import { type ExerciseListItem, filterCatalog } from '#/repositories/exercise-repository.ts';

function builtinItems(): ExerciseListItem[] {
  return BUILTIN_EXERCISES.map((exercise) => ({ exercise, pinned: false, custom: false }));
}

describe('paraglide i18n', () => {
  afterEach(() => {
    cleanup();
    setLocale(baseLocale, { reload: false });
  });

  it('formats pluralized workout counts in English and Chinese', () => {
    expect(formatWorkoutCount(0)).toBe('0 workouts');
    expect(formatWorkoutCount(1)).toBe('1 workout');

    setLocale('zh', { reload: false });
    expect(formatWorkoutCount(0)).toBe('0 次训练');
    expect(formatWorkoutCount(1)).toBe('1 次训练');
    expect(formatWorkoutCount(5)).toBe('5 次训练');
  });

  it('localizes plain-TS domain copy (Jim thoughts, built-in exercises, surprises, set summary)', () => {
    setLocale('zh', { reload: false });

    const subtitle = selectHomeSubtitle(
      {
        hasActiveWorkout: true,
        latestFinished: null,
        now: new Date(2026, 11, 26, 14, 0, 0, 0),
      },
      () => 0,
    );
    expect(subtitle).toEqual({
      context: 'workout-in-progress',
      text: '我先帮你把卧推凳捂热了。',
    });

    const squat = getExercise('builtin:barbell-back-squat');
    expect(squat?.name).toBe('杠铃后深蹲');
    expect(squat?.references?.[0]?.label).toContain('深蹲');
    expect(getCategoryLabel('legs')).toBe('腿部');

    const surprise = JIM_SURPRISES.find((s) => s.id === 'surprise-high-five');
    expect(surprise?.title).toBe('肉垫击掌！');
    expect(formatSetSummary([], 'kg')).toBe('还没记录任何一组');
  });

  it('finds built-in exercises across Mainland, Taiwan, Traditional Chinese, English, and acronyms', () => {
    setLocale('zh', { reload: false });
    const items = builtinItems();

    const searchIds = (query: string) =>
      filterCatalog(items, { category: null, query }).map((it) => it.exercise.id);

    expect(searchIds('杠铃硬举')).toContain('builtin:barbell-deadlift');
    expect(searchIds('罗马尼亚硬举')).toContain('builtin:barbell-romanian-deadlift');
    expect(searchIds('绳索侧平举')).toContain('builtin:cable-lateral-raise');
    expect(searchIds('杠铃肩推')).toContain('builtin:barbell-overhead-press');
    expect(searchIds('杠铃深蹲')).toContain('builtin:barbell-back-squat');
    expect(searchIds('硬舉')).toContain('builtin:barbell-deadlift');
    expect(searchIds('RDL')).toContain('builtin:barbell-romanian-deadlift');
    expect(searchIds('OHP')).toContain('builtin:barbell-overhead-press');
    expect(searchIds('Leg Press')).toContain('builtin:machine-leg-press');
    expect(searchIds('滑輪夾胸')).toContain('builtin:cable-fly');
    expect(searchIds('机械腿推')).toContain('builtin:machine-leg-press');
    expect(searchIds('碎颅者')).toContain('builtin:barbell-skull-crusher');
    expect(searchIds('杠铃 硬举')).toContain('builtin:barbell-deadlift');

    // English build also supports common abbreviations and multi-word queries.
    setLocale('en', { reload: false });
    const enItems = builtinItems();
    const enIds = (query: string) =>
      filterCatalog(enItems, { category: null, query }).map((it) => it.exercise.id);
    expect(enIds('RDL')).toContain('builtin:barbell-romanian-deadlift');
    expect(enIds('OHP')).toContain('builtin:barbell-overhead-press');
    expect(enIds('barbell squat')).toContain('builtin:barbell-back-squat');
  });

  it('localizes validation and backup errors lazily at call time', () => {
    setLocale('zh', { reload: false });

    const parsed = setInputSchema.safeParse({ weight: 0, reps: 5 });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe('重量必须大于 0');
    }

    expect(() => parseBackupJson('not json')).toThrow('无法读取文件——这不是有效的 JSON。');
  });

  it('sorts Chinese strings with zh-Hans-CN collation', () => {
    setLocale('zh', { reload: false });
    const sorted = ['哑铃卧推', '杠铃卧推', '阿诺德推举'].sort(compareLocalizedStrings);
    expect(sorted).toEqual(['阿诺德推举', '杠铃卧推', '哑铃卧推']);
  });

  it('localizes React components and Intl date formatting', () => {
    setLocale('zh', { reload: false });

    render(
      <ActivityBar
        week={{
          weekStart: '2026-12-14',
          weekEnd: '2026-12-20',
          workoutCount: 3,
          isCurrent: false,
        }}
      />,
    );
    expect(screen.getByRole('img', { name: /2026年12月14日.*3 次训练/ })).toBeTruthy();

    cleanup();
    render(<RestTimer workoutId="zh-timer-test" />);
    expect(screen.getByRole('button', { name: '开始' })).toBeTruthy();

    cleanup();
    render(<JimSurpriseModal surprise={JIM_SURPRISES[0]} onClose={() => {}} />);
    expect(screen.getByText('训练完成！')).toBeTruthy();
    expect(screen.getByText('至高荣誉')).toBeTruthy();
  });

  it('links to the Chinese version in English and the English version in Chinese', () => {
    render(<LanguageSwitchLink />);
    const zhLink = screen.getByRole('link', { name: '中文版' });
    expect(zhLink.getAttribute('href')).toBe('https://hit-the-jim-zh.netlify.app/');
    expect(zhLink.getAttribute('hreflang')).toBe('zh-Hans');
    expect(zhLink.getAttribute('lang')).toBe('zh-Hans');
    expect(zhLink.getAttribute('rel')).toBe('alternate');

    cleanup();
    setLocale('zh', { reload: false });
    render(<LanguageSwitchLink />);
    const enLink = screen.getByRole('link', { name: 'English' });
    expect(enLink.getAttribute('href')).toBe('https://hit-the-jim.netlify.app/');
    expect(enLink.getAttribute('hreflang')).toBe('en');
    expect(enLink.getAttribute('lang')).toBe('en');
    expect(enLink.getAttribute('rel')).toBe('alternate');
  });

  it('exposes alternate hreflang head links for English, Chinese, and x-default', () => {
    expect(ALTERNATE_LOCALE_HEAD_LINKS).toEqual([
      { rel: 'alternate', hrefLang: 'en', href: 'https://hit-the-jim.netlify.app/' },
      { rel: 'alternate', hrefLang: 'zh-Hans', href: 'https://hit-the-jim-zh.netlify.app/' },
      { rel: 'alternate', hrefLang: 'x-default', href: 'https://hit-the-jim.netlify.app/' },
    ]);
  });
});
