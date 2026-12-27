import { Globe } from 'lucide-react';

import { getAlternateLocaleLink } from '#/lib/locale.ts';
import { cn } from '#/lib/utils.ts';

export function LanguageSwitchLink({ className }: { className?: string }) {
  const alternate = getAlternateLocaleLink();

  return (
    <a
      href={alternate.href}
      hrefLang={alternate.lang}
      lang={alternate.lang}
      rel="alternate"
      className={cn(
        'inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground/75! underline-offset-4 transition-colors hover:text-foreground! hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        className,
      )}
    >
      <Globe className="size-3" aria-hidden="true" />
      <span>{alternate.label}</span>
    </a>
  );
}
