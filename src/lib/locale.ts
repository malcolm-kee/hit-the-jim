import type { Category } from '#/domain/types.ts';
import { m } from '#/paraglide/messages.js';
import { getLocale } from '#/paraglide/runtime.js';

export const LOCALE_SITE_URLS = {
  en: 'https://hit-the-jim.netlify.app/',
  zh: 'https://hit-the-jim-zh.netlify.app/',
} as const;

export const ALTERNATE_LOCALE_HEAD_LINKS = [
  { rel: 'alternate', hrefLang: 'en', href: LOCALE_SITE_URLS.en },
  { rel: 'alternate', hrefLang: 'zh-Hans', href: LOCALE_SITE_URLS.zh },
  { rel: 'alternate', hrefLang: 'x-default', href: LOCALE_SITE_URLS.en },
] as const;

export interface AlternateLocaleLink {
  readonly label: string;
  readonly href: string;
  readonly lang: string;
}

export function getAlternateLocaleLink(): AlternateLocaleLink {
  if (getLocale() === 'zh') {
    return {
      label: 'English',
      href: LOCALE_SITE_URLS.en,
      lang: 'en',
    };
  }
  return {
    label: '中文版',
    href: LOCALE_SITE_URLS.zh,
    lang: 'zh-Hans',
  };
}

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
