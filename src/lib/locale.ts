import type { Category } from '#/domain/types.ts';
import { m } from '#/paraglide/messages.js';
import { getLocale } from '#/paraglide/runtime.js';

export function getHtmlLang(): string {
  return getLocale() === 'zh' ? 'zh-Hans' : getLocale();
}

export function getIntlLocale(): string {
  return getLocale() === 'zh' ? 'zh-Hans-CN' : 'en';
}

export function compareLocalizedStrings(a: string, b: string): number {
  return a.localeCompare(b, getIntlLocale());
}

export function getCategoryLabel(category: Category): string {
  switch (category) {
    case 'chest':
      return m.categoryChest();
    case 'back':
      return m.categoryBack();
    case 'legs':
      return m.categoryLegs();
    case 'shoulders':
      return m.categoryShoulders();
    case 'arms':
      return m.categoryArms();
    case 'core':
      return m.categoryCore();
  }
}
