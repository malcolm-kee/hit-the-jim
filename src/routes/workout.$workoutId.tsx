import { useAutoAnimate } from '@formkit/auto-animate/react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Link2,
  Pencil,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { CategoryIcon } from '#/components/category-icons.tsx';
import { JimExerciseAvatar } from '#/components/jim-exercise-avatar.tsx';
import { JimSurpriseModal } from '#/components/jim-surprise-modal.tsx';
import { RestTimer, type SetLoggedEvent } from '#/components/rest-timer.tsx';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '#/components/ui/alert-dialog.tsx';
import { Button } from '#/components/ui/button.tsx';
import { Input } from '#/components/ui/input.tsx';
import { Label } from '#/components/ui/label.tsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx';
import { Textarea } from '#/components/ui/textarea.tsx';
import { findLastUndoneExercise } from '#/domain/jim-sprites.ts';
import {
  clearDailySurpriseAftermath,
  type JimSurprise,
  pickAndRememberJimSurprise,
  saveDailySurpriseAftermath,
} from '#/domain/jim-surprises.ts';
import { clearRestTimerState } from '#/domain/rest-timer.ts';
import { formatSetSummary } from '#/domain/set-summary.ts';
import {
  CATEGORIES,
  type Category,
  type Exercise,
  type Unit,
  type WorkoutSet,
} from '#/domain/types.ts';
import {
  customExerciseInputSchema,
  referenceInputSchema,
  setInputSchema,
} from '#/domain/validation.ts';
import { compareLocalizedStrings, getCategoryLabel } from '#/lib/locale.ts';
import { m } from '#/paraglide/messages.js';
import {
  DuplicateExerciseNameError,
  exerciseRepository,
  type ExerciseListItem,
  filterCatalog,
} from '#/repositories/exercise-repository.ts';
import { workoutRepository } from '#/repositories/workout-repository.ts';
import type { BlockView } from '#/repositories/workout-repository.ts';

export const Route = createFileRoute('/workout/$workoutId')({
  loader: async ({ params }) => {
    if (typeof window === 'undefined') return 'loading' as const;
    return workoutRepository.getWorkoutView(params.workoutId);
  },
  // Local IndexedDB reads take ~1ms; resolve fresh workout data before committing so
  // RestTimer + Jim are already mounted for view transitions without a loading flash.
  gcTime: 0,
  component: WorkoutScreen,
});

function WorkoutScreen() {
  const { workoutId } = Route.useParams();
  const initialView = Route.useLoaderData();
  const navigate = useNavigate();
  // Edit mode walls editing behind an intentional tap; the read-only history view
  // is the default for finished and in-progress workouts alike.
  const [editing, setEditing] = useState(false);
  const [setLoggedEvent, setSetLoggedEvent] = useState<SetLoggedEvent | null>(null);
  const [completionSurprise, setCompletionSurprise] = useState<JimSurprise | null>(null);
  // 'loading' sentinel distinguishes "still reading" from "not found / deleted".
  const view = useLiveQuery(
    () => workoutRepository.getWorkoutView(workoutId),
    [workoutId],
    initialView,
  );
  const [lastSelectedAt, setLastSelectedAt] = useState<Map<string, number>>(() => new Map());
  useEffect(() => {
    let cancelled = false;
    void workoutRepository.getExerciseLastSelectedAt().then((next) => {
      if (!cancelled) setLastSelectedAt(next);
    });
    return () => {
      cancelled = true;
    };
  }, [workoutId]);
  const [blocksParent] = useAutoAnimate();

  if (view === 'loading') {
    return (
      <main className="mx-auto max-w-md px-5 py-10 text-muted-foreground">{m.commonLoading()}</main>
    );
  }

  if (!view) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-5 py-10">
        <p className="text-muted-foreground">{m.workoutNotFound()}</p>
        <Link to="/" className="text-primary underline-offset-4 hover:underline">
          {m.navBackToHome()}
        </Link>
      </main>
    );
  }

  const { workout, blocks } = view;
  const finished = workout.finishedAt !== null;
  // The append/add affordances: always for an in-progress session, and in edit mode.
  const showAppend = !finished || editing;
  const activeExercise = findLastUndoneExercise(blocks);

  function handleSetLogged(setNumber: number, exercise?: Exercise) {
    setSetLoggedEvent((prev) => ({ setNumber, nonce: (prev?.nonce ?? 0) + 1, exercise }));
  }

  async function handleFinish() {
    if (completionSurprise) return;
    await workoutRepository.finishWorkout(workoutId);
    clearRestTimerState(workoutId);
    setCompletionSurprise(pickAndRememberJimSurprise());
  }

  function handleAcceptSurprise(surprise: JimSurprise) {
    saveDailySurpriseAftermath(surprise.id, workoutId);
  }

  async function handleCloseSurprise() {
    // Keep the modal mounted until the route swap commits inside startViewTransition
    // so Jim's [view-transition-name:jim] element is captured in the outgoing snapshot.
    await navigate({ to: '/', viewTransition: true });
  }

  async function handleDelete() {
    await workoutRepository.deleteWorkout(workoutId);
    clearRestTimerState(workoutId);
    clearDailySurpriseAftermath(workoutId);
    await navigate({ to: '/', viewTransition: true });
  }

  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-5 pt-6 ${finished ? 'pb-6' : 'pb-36'}`}
    >
      <header className="flex items-center justify-between gap-3">
        <Link
          to="/"
          viewTransition
          aria-label={m.navBackToHome()}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-accent"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="flex-1 text-center">
          {editing ? (
            <Input
              type="date"
              aria-label={m.workoutDateAria()}
              value={workout.date}
              onChange={(e) => {
                if (e.target.value)
                  void workoutRepository.updateWorkoutDate(workoutId, e.target.value);
              }}
              className="mx-auto w-40 text-center"
            />
          ) : (
            <p className="font-extrabold tabular-nums">{workout.date}</p>
          )}
          <p className="text-xs font-bold tracking-wide text-primary uppercase">
            {finished
              ? m.workoutStatusFinished({ unit: workout.unit })
              : m.workoutStatusInProgress({ unit: workout.unit })}
          </p>
        </div>
        {editing ? (
          <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
            {m.commonDone()}
          </Button>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5">
            {finished ? (
              <span className="inline-flex size-9 items-center justify-center text-primary">
                <Check className="size-5" />
              </span>
            ) : (
              <Button size="sm" className="pj-btn-tactile font-bold" onClick={handleFinish}>
                {m.workoutFinish()}
              </Button>
            )}
            <Button
              size="icon-sm"
              variant="outline"
              aria-label={m.workoutEditAria()}
              className="border-2 border-[var(--pj-ink)] bg-card"
              onClick={() => setEditing(true)}
            >
              <Pencil />
            </Button>
          </div>
        )}
      </header>

      {finished && !editing ? (
        // Read-only detail: show the note only when present, as plain text.
        workout.note ? (
          <p className="pj-card-soft p-3 text-sm whitespace-pre-wrap">{workout.note}</p>
        ) : null
      ) : (
        <Textarea
          placeholder={m.workoutNotePlaceholder()}
          defaultValue={workout.note ?? ''}
          onBlur={(e) => void workoutRepository.updateWorkoutNote(workoutId, e.target.value)}
          className="bg-card/80"
        />
      )}

      <div ref={blocksParent} className="flex flex-col gap-4">
        {blocks.map((block, i) => (
          <BlockCard
            key={block.block.id}
            block={block}
            unit={workout.unit}
            editing={editing}
            showAppend={showAppend}
            canMoveUp={i > 0}
            canMoveDown={i < blocks.length - 1}
            onSetLogged={handleSetLogged}
          />
        ))}
      </div>

      {showAppend && <AddExercise workoutId={workoutId} lastSelectedAt={lastSelectedAt} />}

      {editing && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="lg">
              <Trash2 /> {m.workoutDeleteButton()}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{m.workoutDeleteDialogTitle()}</AlertDialogTitle>
              <AlertDialogDescription>{m.workoutDeleteDialogDescription()}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{m.commonCancel()}</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                {m.commonDelete()}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {!finished && (
        <RestTimer
          key={workoutId}
          workoutId={workoutId}
          setLoggedEvent={setLoggedEvent}
          activeExercise={activeExercise}
          hideJim={!!completionSurprise}
        />
      )}
      <JimSurpriseModal
        surprise={completionSurprise}
        onAccept={handleAcceptSurprise}
        onClose={handleCloseSurprise}
      />
    </main>
  );
}

function BlockCard({
  block,
  unit,
  editing,
  showAppend,
  canMoveUp,
  canMoveDown,
  onSetLogged,
}: {
  block: BlockView;
  unit: Unit;
  editing: boolean;
  showAppend: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSetLogged: (setNumber: number, exercise?: Exercise) => void;
}) {
  const lastSet = block.sets.at(-1);
  const [setsParent] = useAutoAnimate();
  const [expanded, setExpanded] = useState(!block.done);
  useEffect(() => {
    if (block.done) setExpanded(false);
  }, [block.done]);
  // Previous performance ("last time"): the most recent prior Sets for this
  // Exercise, drawn from finished Workouts. Read-only display + seed source.
  const previousPerformance = useLiveQuery(
    () => workoutRepository.getPreviousPerformance(block.block.exerciseId, block.block.workoutId),
    [block.block.exerciseId, block.block.workoutId],
  );
  const firstPrevious = previousPerformance?.[0];
  // The draft seeds from the row above (clone the last Set); for the first Set,
  // from last time's first Set when there is history; otherwise blank.
  const seed = lastSet ?? firstPrevious;

  const detailsVisible = !block.done || expanded;
  const setSummary = formatSetSummary(block.sets, unit);

  async function handleDone() {
    await workoutRepository.markBlockDone(block.block.id);
    setExpanded(false);
  }

  return (
    <section
      className={
        block.done && !expanded
          ? 'pj-card-soft flex flex-col gap-2 px-4 py-3'
          : 'pj-card flex flex-col gap-3 p-4'
      }
    >
      <div className="flex items-center gap-2.5">
        <JimExerciseAvatar exercise={block.exercise ?? { id: block.block.exerciseId }} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 truncate font-extrabold">
              {!showAppend && block.exercise ? (
                <Link
                  to="/progress/exercise/$exerciseId"
                  params={{ exerciseId: block.block.exerciseId }}
                  className="underline-offset-4 hover:text-primary hover:underline"
                >
                  {block.exercise.name}
                </Link>
              ) : (
                (block.exercise?.name ?? m.commonUnknownExercise())
              )}
            </h2>
            {block.done && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--pj-teal-soft)] px-2 py-0.5 text-xs font-bold text-primary">
                <Check className="size-3.5" /> {m.commonDone()}
              </span>
            )}
            {block.done ? (
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={
                  expanded ? m.workoutCollapseExerciseAria() : m.workoutExpandExerciseAria()
                }
                aria-expanded={expanded}
                onClick={() => setExpanded((open) => !open)}
              >
                {expanded ? <ChevronUp /> : <ChevronDown />}
              </Button>
            ) : (
              showAppend && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="pj-btn-tactile h-7 bg-background px-2.5 text-xs font-extrabold"
                  onClick={() => void handleDone()}
                >
                  <Check /> {m.commonDone()}
                </Button>
              )
            )}
            {editing && (
              <div className="flex items-center gap-1">
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={m.workoutMoveExerciseUpAria()}
                  disabled={!canMoveUp}
                  onClick={() => void workoutRepository.moveBlock(block.block.id, 'up')}
                >
                  <ChevronUp />
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={m.workoutMoveExerciseDownAria()}
                  disabled={!canMoveDown}
                  onClick={() => void workoutRepository.moveBlock(block.block.id, 'down')}
                >
                  <ChevronDown />
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={m.workoutRemoveExerciseAria()}
                  className="text-destructive hover:text-destructive"
                  onClick={() => void workoutRepository.removeBlock(block.block.id)}
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </div>
          {!detailsVisible && (
            <p className="truncate text-xs font-semibold text-muted-foreground tabular-nums">
              {setSummary}
            </p>
          )}
        </div>
      </div>

      {detailsVisible && (
        <>
          <BlockReferences exerciseId={block.block.exerciseId} />

          {showAppend && previousPerformance && previousPerformance.length > 0 && (
            <p className="text-xs font-medium text-muted-foreground">
              {m.workoutLastTime()}{' '}
              <span className="font-bold text-foreground tabular-nums">
                {formatSetSummary(previousPerformance, unit)}
              </span>
            </p>
          )}

          {block.sets.length === 0 ? (
            <p className="text-sm text-muted-foreground">{m.workoutNoSetsYet()}</p>
          ) : (
            <ol ref={setsParent} className="flex flex-col gap-1.5">
              {block.sets.map((set, i) =>
                editing ? (
                  <EditableSetRow
                    key={set.id}
                    set={set}
                    index={i}
                    canMoveUp={i > 0}
                    canMoveDown={i < block.sets.length - 1}
                  />
                ) : (
                  <li
                    key={set.id}
                    className="flex items-baseline gap-3 rounded-lg border border-border/70 bg-[var(--pj-surface-soft)] px-3 py-1.5 text-[15px]"
                  >
                    <span className="w-5 text-right text-xs font-extrabold text-muted-foreground tabular-nums">
                      {i + 1}
                    </span>
                    <span className="font-extrabold text-foreground tabular-nums">
                      {set.weight} {unit} × {set.reps}
                    </span>
                  </li>
                ),
              )}
            </ol>
          )}

          {showAppend && (
            // Re-keyed on the seed's id so the draft re-seeds when a Set is committed
            // (clone the row above) or when last-time history loads in for the first Set.
            <SetEntry
              key={seed?.id ?? 'first'}
              blockId={block.block.id}
              seed={seed}
              nextSetNumber={block.sets.length + 1}
              onSetLogged={(setNumber) => onSetLogged(setNumber, block.exercise)}
            />
          )}
        </>
      )}
    </section>
  );
}

/**
 * The Exercise's how-to links, as a collapsible disclosure on the BlockCard.
 * Shows curated shipped References (read-only) merged with the user's own;
 * tapping one opens it externally. View and manage are always available because
 * references are per-Exercise preferences, not Workout data, so the workout's
 * finished/edit state doesn't gate them. Only the user's own References can be
 * removed; shipped ones are a read-only baseline.
 */
function BlockReferences({ exerciseId }: { exerciseId: string }) {
  const [open, setOpen] = useState(false);
  const references = useLiveQuery(() => exerciseRepository.getReferences(exerciseId), [exerciseId]);
  const count = references?.length ?? 0;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-1.5 self-start text-xs text-muted-foreground hover:text-foreground"
      >
        <Link2 className="size-3.5" />
        {count > 0 ? m.workoutReferencesCount({ count }) : m.workoutReferences()}
        {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
      </button>

      {open && (
        <div className="flex flex-col gap-2 rounded-md border bg-muted/20 p-3">
          {count === 0 ? (
            <p className="text-xs text-muted-foreground">{m.workoutReferencesEmpty()}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {references!.map((ref) => (
                <li
                  key={ref.source === 'user' ? ref.id : `shipped:${ref.url}`}
                  className="flex items-center gap-2 text-sm"
                >
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-primary underline-offset-4 hover:underline"
                  >
                    <ExternalLink className="size-3.5 shrink-0" />
                    <span className="truncate">{ref.label ?? ref.url}</span>
                  </a>
                  {ref.source === 'user' && (
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={m.workoutReferenceRemoveAria({ label: ref.label ?? ref.url })}
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => void exerciseRepository.removeReference(exerciseId, ref.id)}
                    >
                      <X />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <AddReferenceForm exerciseId={exerciseId} />
        </div>
      )}
    </div>
  );
}

/** Inline form to attach a how-to link: a required http(s) URL and an optional
 * label. Clears on success so several can be added in a row. */
function AddReferenceForm({ exerciseId }: { exerciseId: string }) {
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const parsed = referenceInputSchema.safeParse({ url, label });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? m.validationUrlInvalid());
      return;
    }
    setError(null);
    await exerciseRepository.addReference(exerciseId, parsed.data);
    setUrl('');
    setLabel('');
  }

  return (
    <form onSubmit={handleAdd} className="flex flex-col gap-2 border-t pt-2">
      <Input
        type="url"
        inputMode="url"
        aria-label={m.workoutReferenceUrlAria()}
        placeholder={m.workoutReferenceUrlPlaceholder()}
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setError(null);
        }}
        className="h-8"
      />
      <div className="flex items-center gap-2">
        <Input
          aria-label={m.workoutReferenceLabelAria()}
          placeholder={m.workoutReferenceLabelPlaceholder()}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="h-8 flex-1"
        />
        <Button type="submit" size="sm" variant="secondary">
          <Plus /> {m.commonAdd()}
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </form>
  );
}

/** One Set rendered as inline weight/reps inputs (commits on blur), with reorder + remove. */
function EditableSetRow({
  set,
  index,
  canMoveUp,
  canMoveDown,
}: {
  set: WorkoutSet;
  index: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const [weight, setWeight] = useState(String(set.weight));
  const [reps, setReps] = useState(String(set.reps));

  function commit() {
    const parsed = setInputSchema.safeParse({ weight: Number(weight), reps: Number(reps) });
    if (!parsed.success) {
      // Reject the invalid edit and snap back to the persisted values.
      setWeight(String(set.weight));
      setReps(String(set.reps));
      return;
    }
    if (parsed.data.weight !== set.weight || parsed.data.reps !== set.reps) {
      void workoutRepository.updateSet(set.id, parsed.data);
    }
  }

  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="w-5 text-right tabular-nums text-muted-foreground">{index + 1}</span>
      <Input
        type="number"
        inputMode="decimal"
        step="any"
        min="0"
        aria-label={m.workoutWeightLabel()}
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={commit}
        className="h-8 flex-1"
      />
      <span className="text-muted-foreground">×</span>
      <Input
        type="number"
        inputMode="numeric"
        step="1"
        min="0"
        aria-label={m.workoutRepsLabel()}
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        onBlur={commit}
        className="h-8 flex-1"
      />
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={m.workoutMoveSetUpAria()}
        disabled={!canMoveUp}
        onClick={() => void workoutRepository.moveSet(set.id, 'up')}
      >
        <ChevronUp />
      </Button>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={m.workoutMoveSetDownAria()}
        disabled={!canMoveDown}
        onClick={() => void workoutRepository.moveSet(set.id, 'down')}
      >
        <ChevronDown />
      </Button>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={m.workoutRemoveSetAria()}
        className="text-destructive hover:text-destructive"
        onClick={() => void workoutRepository.removeSet(set.id)}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

function SetEntry({
  blockId,
  seed,
  nextSetNumber,
  onSetLogged,
}: {
  blockId: string;
  seed: { weight: number; reps: number } | undefined;
  nextSetNumber: number;
  onSetLogged: (setNumber: number) => void;
}) {
  const [weight, setWeight] = useState(seed ? String(seed.weight) : '');
  const [reps, setReps] = useState(seed ? String(seed.reps) : '');
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const parsed = setInputSchema.safeParse({ weight: Number(weight), reps: Number(reps) });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? m.validationSetInvalidFallback());
      return;
    }
    setError(null);
    await workoutRepository.addSet(blockId, parsed.data);
    onSetLogged(nextSetNumber);
    // The block's live view updates, remounting this form seeded from the new set.
  }

  return (
    <form onSubmit={handleAdd} className="flex flex-col gap-2 pt-0.5">
      <div className="flex items-end gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <Label
            htmlFor={`${blockId}-weight`}
            className="text-[11px] font-extrabold tracking-wide text-muted-foreground uppercase"
          >
            {m.workoutWeightLabel()}
          </Label>
          <Input
            id={`${blockId}-weight`}
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder="0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="h-10 border-2 border-[var(--pj-ink)] bg-card font-extrabold tabular-nums"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <Label
            htmlFor={`${blockId}-reps`}
            className="text-[11px] font-extrabold tracking-wide text-muted-foreground uppercase"
          >
            {m.workoutRepsLabel()}
          </Label>
          <Input
            id={`${blockId}-reps`}
            type="number"
            inputMode="numeric"
            step="1"
            min="0"
            placeholder="0"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            className="h-10 border-2 border-[var(--pj-ink)] bg-card font-extrabold tabular-nums"
          />
        </div>
        <Button type="submit" className="pj-btn-coral h-10 rounded-lg px-3.5 font-extrabold">
          <Plus /> {m.workoutAddSet()}
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </form>
  );
}

function AddExercise({
  workoutId,
  lastSelectedAt,
}: {
  workoutId: string;
  lastSelectedAt: ReadonlyMap<string, number>;
}) {
  const [picking, setPicking] = useState(false);

  if (!picking) {
    return (
      <Button variant="outline" size="lg" onClick={() => setPicking(true)}>
        <Plus /> {m.workoutAddExercise()}
      </Button>
    );
  }

  return (
    <ExercisePicker
      workoutId={workoutId}
      lastSelectedAt={lastSelectedAt}
      onClose={() => setPicking(false)}
    />
  );
}

/**
 * Recent-first picker. Default view = Exercises selected before this page read,
 * plus the user's pinned Exercises (a short list). Two browse controls reach the
 * full catalog: the always-on search box (by name) and a row of category chips.
 * "All" + empty search keeps the short list; a chip or a query opens the full
 * catalog, and the two combine. Pinning is one tap and persists via the
 * ExercisePreference record; selecting (tap the name) and pinning are
 * independent. Custom Exercises can be created inline from the search query or a
 * blank entry, pre-seeded with the active category, and archived from their row;
 * built-ins are read-only and show no archive action.
 */
function sortByLastSelected(
  items: readonly ExerciseListItem[],
  lastSelectedAt: ReadonlyMap<string, number>,
): ExerciseListItem[] {
  return [...items].sort((a, b) => {
    const aLast = lastSelectedAt.get(a.exercise.id) ?? 0;
    const bLast = lastSelectedAt.get(b.exercise.id) ?? 0;
    if (aLast !== bLast) return bLast - aLast;
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return compareLocalizedStrings(a.exercise.name, b.exercise.name);
  });
}

function ExercisePicker({
  workoutId,
  lastSelectedAt,
  onClose,
}: {
  workoutId: string;
  lastSelectedAt: ReadonlyMap<string, number>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  // The active category chip (null = the "All" chip). With "All" + an empty
  // query the picker shows the short list; a chip or a query opens browse.
  const [category, setCategory] = useState<Category | null>(null);
  // null = browsing; a string = the create form is open, seeded with that name.
  const [creatingInitial, setCreatingInitial] = useState<string | null>(null);
  const items = useLiveQuery(() => exerciseRepository.listExercises(), []);
  const q = query.trim().toLowerCase();
  const searching = q.length > 0;
  const browsing = searching || category !== null;
  const sortedItems = sortByLastSelected(items ?? [], lastSelectedAt);
  // Category chip + search box drive the in-memory browse. The default short
  // list includes pinned Exercises and Exercises selected in earlier reads.
  const visible = browsing
    ? filterCatalog(sortedItems, { category, query })
    : sortedItems.filter((it) => it.pinned || lastSelectedAt.has(it.exercise.id));
  // Don't offer to create a name that already exists anywhere in the live catalog
  // (checked across the whole catalog, not only what the current filter shows).
  const exactLiveMatch = (items ?? []).some((it) => it.exercise.name.toLowerCase() === q);

  async function pick(exerciseId: string) {
    await workoutRepository.addBlock(workoutId, exerciseId);
    onClose();
  }

  return (
    <section className="flex flex-col gap-2 rounded-lg border p-2">
      <div className="flex items-center justify-between px-2 py-1">
        <span className="text-sm font-medium">
          {creatingInitial === null ? m.workoutPickExerciseTitle() : m.workoutNewExerciseTitle()}
        </span>
        <Button variant="ghost" size="sm" onClick={onClose}>
          {m.commonCancel()}
        </Button>
      </div>

      {creatingInitial !== null ? (
        <CreateCustomExercise
          initialName={creatingInitial}
          initialCategory={category ?? undefined}
          onCreated={(exerciseId) => void pick(exerciseId)}
          onCancel={() => setCreatingInitial(null)}
        />
      ) : items === undefined ? (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">{m.commonLoading()}</p>
      ) : (
        <>
          <Input
            type="search"
            aria-label={m.workoutSearchExercisesAria()}
            placeholder={m.workoutSearchExercisesPlaceholder()}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {/* Category chips browse the full catalog: "All" is the
              pinned-only default; a chip filters to that Category, pinned-first. */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((c) => (
              <CategoryChip
                key={c}
                category={c}
                active={category === c}
                // Tapping the active chip toggles back to "All".
                onClick={() => setCategory((cur) => (cur === c ? null : c))}
              />
            ))}
          </div>
          <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
            {visible.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {browsing ? m.workoutNoExercisesMatch() : m.workoutNoPinnedExercises()}
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {visible.map((it) => (
                  <li key={it.exercise.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void pick(it.exercise.id)}
                      className="flex flex-1 items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
                    >
                      <span>{it.exercise.name}</span>
                      {/* The per-row category label is redundant once a chip filters
                          to one category, so show it only in the "All" view. */}
                      {category === null && it.exercise.category && (
                        <span className="text-xs text-muted-foreground">
                          {getCategoryLabel(it.exercise.category)}
                        </span>
                      )}
                    </button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={
                        it.pinned
                          ? m.workoutUnpinExerciseAria({ name: it.exercise.name })
                          : m.workoutPinExerciseAria({ name: it.exercise.name })
                      }
                      aria-pressed={it.pinned}
                      className={it.pinned ? 'text-primary' : 'text-muted-foreground'}
                      onClick={() => void exerciseRepository.setPinned(it.exercise.id, !it.pinned)}
                    >
                      <Pin className={it.pinned ? 'fill-current' : undefined} />
                    </Button>
                    {it.custom && <ArchiveCustomButton exercise={it.exercise} />}
                  </li>
                ))}
              </ul>
            )}

            {/* Create affordance: from the typed query while searching, else a blank entry. */}
            {searching ? (
              !exactLiveMatch && (
                <button
                  type="button"
                  onClick={() => setCreatingInitial(query.trim())}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-primary hover:bg-accent"
                >
                  <Plus className="size-4" /> {m.workoutCreateQuery({ name: query.trim() })}
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => setCreatingInitial('')}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-primary hover:bg-accent"
              >
                <Plus className="size-4" /> {m.workoutNewExerciseTitle()}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** A single category filter chip for the picker's browse row. */
function CategoryChip({
  category,
  active,
  onClick,
}: {
  category: Category;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-accent'
      }`}
    >
      <CategoryIcon category={category} className="size-4.5" />
      {getCategoryLabel(category)}
    </button>
  );
}

/**
 * Inline form to create a Custom Exercise: a required name (seeded from the
 * search query) and an optional Category (pre-seeded from the active category
 * chip). On success the new Exercise is pinned and handed back so the picker can
 * add it to the Block immediately. A duplicate name is rejected by the repository
 * and surfaced as an inline error.
 */
function CreateCustomExercise({
  initialName,
  initialCategory,
  onCreated,
  onCancel,
}: {
  initialName: string;
  initialCategory?: Category;
  onCreated: (exerciseId: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  // '' is the sentinel for "no category" (a Radix Select item can't hold '').
  const [category, setCategory] = useState<Category | ''>(initialCategory ?? '');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = customExerciseInputSchema.safeParse({ name, category: category || undefined });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? m.validationNameFallback());
      return;
    }
    try {
      const exercise = await exerciseRepository.createCustomExercise(parsed.data);
      onCreated(exercise.id);
    } catch (err) {
      if (err instanceof DuplicateExerciseNameError) {
        setError(err.message);
        return;
      }
      throw err;
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-1">
      <div className="flex flex-col gap-1">
        <Label htmlFor="custom-name">{m.workoutCustomNameLabel()}</Label>
        <Input
          id="custom-name"
          placeholder={m.workoutCustomNamePlaceholder()}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="custom-category">{m.workoutCustomCategoryLabel()}</Label>
        <Select
          value={category || 'none'}
          onValueChange={(v) => setCategory(v === 'none' ? '' : (v as Category))}
        >
          <SelectTrigger id="custom-category" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{m.workoutCustomNoCategory()}</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {getCategoryLabel(c)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {m.commonBack()}
        </Button>
        <Button type="submit" size="sm">
          <Plus /> {m.workoutCustomCreateAndAdd()}
        </Button>
      </div>
    </form>
  );
}

/**
 * Archive (soft-delete) a Custom Exercise from its picker row, behind a confirm
 * dialog. Only rendered for customs — built-ins are read-only.
 */
function ArchiveCustomButton({ exercise }: { exercise: Exercise }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={m.workoutArchiveExerciseAria({ name: exercise.name })}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.workoutArchiveDialogTitle({ name: exercise.name })}
          </AlertDialogTitle>
          <AlertDialogDescription>{m.workoutArchiveDialogDescription()}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.commonCancel()}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => void exerciseRepository.archiveCustomExercise(exercise.id)}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {m.commonArchive()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
