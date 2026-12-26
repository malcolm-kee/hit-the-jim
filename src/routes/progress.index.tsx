import { createFileRoute, Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';

import { ExerciseProgressCard } from '#/components/exercise-progress-card.tsx';
import { m } from '#/paraglide/messages.js';
import { progressRepository } from '#/repositories/progress-repository.ts';

export const Route = createFileRoute('/progress/')({ component: ProgressScreen });

function ProgressScreen() {
  const progress = useLiveQuery(
    () => progressRepository.listExerciseProgress(),
    [],
    'loading' as const,
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-6">
      <header className="flex items-center gap-3">
        <Link
          to="/"
          aria-label={m.navBackToHome()}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-accent"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="font-pixel text-sm leading-snug text-foreground">{m.progressTitle()}</h1>
          <p className="mt-0.5 text-xs font-medium text-muted-foreground">{m.progressSubtitle()}</p>
        </div>
      </header>

      {progress === 'loading' ? (
        <div className="flex flex-col gap-3" aria-label={m.progressLoadingAria()}>
          <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
          <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
        </div>
      ) : progress.length === 0 ? (
        <section className="pj-card p-5">
          <h2 className="font-extrabold">{m.progressEmptyTitle()}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{m.progressEmptyDescription()}</p>
        </section>
      ) : (
        <ul className="pj-card divide-y divide-border/70 overflow-hidden">
          {progress.map((item) => (
            <li key={item.exerciseId}>
              <ExerciseProgressCard progress={item} embedded />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
