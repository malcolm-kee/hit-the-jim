import type { HomeSubtitleResult } from '#/domain/jim-thoughts.ts';

export interface JimThoughtCloudProps {
  readonly subtitle: HomeSubtitleResult;
}

/**
 * Renders the Home subtitle line under "Hit the Jim".
 *
 * Baseline app copy ("Ready when you are." / "Workout waiting for you.") stays plain
 * muted text; when Jim takes over with a contextual thought, it appears inside a
 * scalloped ink-outlined thought cloud with shadowed trailing bubbles pointing toward Jim.
 */
export function JimThoughtCloud({ subtitle }: JimThoughtCloudProps) {
  if (subtitle.context === 'default') {
    return (
      <div className="flex min-h-8 items-center">
        <p className="text-xs leading-4 font-medium text-muted-foreground">{subtitle.text}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-8 items-center">
      <p
        data-jim-thought={subtitle.context}
        className="relative inline-flex max-w-full items-center px-3.5 py-1.5 text-xs leading-4 font-semibold text-foreground"
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          {/* Outer ink silhouette + tactile bottom shadow */}
          <span className="absolute inset-0 rounded-full bg-[var(--pj-ink)] shadow-[0_2.5px_0_var(--pj-ink)]" />
          <span className="absolute -top-[5px] left-[8%] h-[18px] w-[26%] rounded-full bg-[var(--pj-ink)]" />
          <span className="absolute -top-[8px] left-[28%] h-[22px] w-[30%] rounded-full bg-[var(--pj-ink)]" />
          <span className="absolute -top-[6px] left-[52%] h-[20px] w-[26%] rounded-full bg-[var(--pj-ink)]" />
          <span className="absolute -top-[4px] right-[8%] h-[17px] w-[24%] rounded-full bg-[var(--pj-ink)]" />

          {/* Seamless inner fill inset 2px from every edge */}
          <span className="absolute inset-[2px] rounded-full bg-[var(--pj-surface-soft)]" />
          <span className="absolute -top-[3px] left-[calc(8%+2px)] h-[14px] w-[calc(26%-4px)] rounded-full bg-[var(--pj-surface-soft)]" />
          <span className="absolute -top-[6px] left-[calc(28%+2px)] h-[18px] w-[calc(30%-4px)] rounded-full bg-[var(--pj-surface-soft)]" />
          <span className="absolute -top-[4px] left-[calc(52%+2px)] h-[16px] w-[calc(26%-4px)] rounded-full bg-[var(--pj-surface-soft)]" />
          <span className="absolute -top-[2px] right-[calc(8%+2px)] h-[13px] w-[calc(24%-4px)] rounded-full bg-[var(--pj-surface-soft)]" />

          {/* Trailing thought bubbles with matching ink border + bottom drop shadow */}
          <span
            data-thought-dot="1"
            className="absolute right-6 -bottom-3.5 size-2.5 rounded-full border-2 border-[var(--pj-ink)] bg-[var(--pj-surface-soft)] shadow-[0_1.5px_0_var(--pj-ink)]"
          />
          <span
            data-thought-dot="2"
            className="absolute right-2.5 -bottom-6 size-2 rounded-full border-[1.5px] border-[var(--pj-ink)] bg-[var(--pj-surface-soft)] shadow-[0_1.5px_0_var(--pj-ink)]"
          />
        </span>

        <span className="relative z-10">{subtitle.text}</span>
      </p>
    </div>
  );
}
