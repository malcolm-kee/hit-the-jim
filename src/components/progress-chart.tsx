import { useEffect, useMemo, useState } from 'react';

import type { Unit } from '#/domain/types.ts';
import { m } from '#/paraglide/messages.js';
import type { ExerciseProgressPoint } from '#/repositories/progress-repository.ts';

const WIDTH = 360;
const HEIGHT = 190;
const LEFT = 42;
const RIGHT = 12;
const TOP = 14;
const BOTTOM = 30;

export function ProgressChart({
  points,
  unit,
  perch,
}: {
  points: ExerciseProgressPoint[];
  unit: Unit;
  perch?: React.ReactNode;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? points : points.slice(-12);
  const [selectedId, setSelectedId] = useState(() => visible.at(-1)?.workout.id);

  useEffect(() => {
    setShowAll(false);
    setSelectedId(points.at(-1)?.workout.id);
  }, [points, unit]);

  const coordinates = useMemo(() => chartCoordinates(visible), [visible]);
  const selected = visible.find((point) => point.workout.id === selectedId) ?? visible.at(-1);

  if (visible.length === 0) return null;

  const stepPath = stairStepPath(coordinates.points);

  return (
    <div className="flex flex-col gap-3">
      <p
        aria-live="polite"
        className="min-h-6 text-center text-sm font-bold text-foreground tabular-nums"
      >
        {selected && pointLabel(selected)}
      </p>
      <div className={perch ? 'relative mt-10' : 'relative'}>
        {perch}
        <div className="pj-card overflow-x-auto p-3">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="h-auto w-full min-w-72"
            role="group"
            aria-label={m.progressChartAria({ unit })}
          >
            <line x1={LEFT} y1={TOP} x2={LEFT} y2={HEIGHT - BOTTOM} className="stroke-border" />
            <line
              x1={LEFT}
              y1={HEIGHT - BOTTOM}
              x2={WIDTH - RIGHT}
              y2={HEIGHT - BOTTOM}
              className="stroke-border"
            />
            <text
              x={LEFT - 6}
              y={TOP + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[10px] font-semibold"
            >
              {coordinates.maxWeight}
            </text>
            <text
              x={LEFT - 6}
              y={HEIGHT - BOTTOM + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[10px] font-semibold"
            >
              {coordinates.minWeight}
            </text>
            <path
              d={stepPath}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.75"
              strokeLinejoin="miter"
              strokeLinecap="square"
              className="text-primary"
            />
            {coordinates.points.map(({ point, x, y }) => {
              const selectedPoint = point.workout.id === selected?.workout.id;
              const size = selectedPoint ? 11 : 8;
              return (
                <rect
                  key={point.workout.id}
                  x={x - size / 2}
                  y={y - size / 2}
                  width={size}
                  height={size}
                  rx={selectedPoint ? 2 : 1.5}
                  tabIndex={0}
                  role="button"
                  aria-label={pointLabel(point)}
                  aria-pressed={selectedPoint}
                  onClick={() => setSelectedId(point.workout.id)}
                  onFocus={() => setSelectedId(point.workout.id)}
                  onMouseEnter={() => setSelectedId(point.workout.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedId(point.workout.id);
                    }
                  }}
                  className={
                    selectedPoint
                      ? 'cursor-pointer fill-primary stroke-[var(--pj-ink)] stroke-[2] outline-none focus:stroke-[3]'
                      : 'cursor-pointer fill-background stroke-primary stroke-[2.5] outline-none focus:stroke-[var(--pj-ink)] focus:stroke-[3]'
                  }
                />
              );
            })}
            <text
              x={LEFT}
              y={HEIGHT - 8}
              textAnchor="start"
              className="fill-muted-foreground text-[10px] font-semibold"
            >
              {visible[0]!.workout.date}
            </text>
            <text
              x={WIDTH - RIGHT}
              y={HEIGHT - 8}
              textAnchor="end"
              className="fill-muted-foreground text-[10px] font-semibold"
            >
              {visible.at(-1)!.workout.date}
            </text>
          </svg>
        </div>
      </div>
      {points.length > 12 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="self-center text-sm font-bold text-primary underline-offset-4 hover:underline"
        >
          {showAll ? m.progressChartShowRecent() : m.progressChartViewAll({ count: points.length })}
        </button>
      )}
    </div>
  );
}

export function Sparkline({ points, unit }: { points: ExerciseProgressPoint[]; unit: Unit }) {
  const coordinates = chartCoordinates(points, 84, 30, 4, 6, 6, 5);
  const stepPath = stairStepPath(coordinates.points);
  const last = coordinates.points.at(-1);

  return (
    <div className="flex shrink-0 flex-col items-end gap-0.5">
      <span className="sr-only">{m.progressSparklineSrOnly({ unit })}</span>
      <svg
        viewBox="0 0 84 30"
        className="h-[30px] w-[84px]"
        role="img"
        aria-label={m.progressSparklineAria({ unit })}
      >
        <path
          d={stepPath}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="miter"
          strokeLinecap="square"
          className="text-primary"
        />
        {last && (
          <rect
            x={last.x - 3.5}
            y={last.y - 3.5}
            width={7}
            height={7}
            rx={1.5}
            className="fill-primary"
          />
        )}
      </svg>
    </div>
  );
}

function stairStepPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const point = points[i]!;
    d += ` H ${point.x} V ${point.y}`;
  }
  return d;
}

function pointLabel(point: ExerciseProgressPoint): string {
  return `${point.workout.date} · ${point.bestSet.weight} ${point.workout.unit} × ${point.bestSet.reps}`;
}

function chartCoordinates(
  points: ExerciseProgressPoint[],
  width = WIDTH,
  height = HEIGHT,
  left = LEFT,
  right = RIGHT,
  top = TOP,
  bottom = BOTTOM,
) {
  const weights = points.map((point) => point.bestSet.weight);
  const minWeight = Math.min(...weights);
  const maxWeight = Math.max(...weights);
  const spread = maxWeight - minWeight;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  return {
    minWeight,
    maxWeight,
    points: points.map((point, index) => ({
      point,
      // Points are ordered by Workout date (then finishedAt); even spacing keeps
      // same-date Workouts independently selectable on a small touch screen.
      x: left + (points.length === 1 ? chartWidth / 2 : (index / (points.length - 1)) * chartWidth),
      y:
        top +
        (spread === 0
          ? chartHeight / 2
          : ((maxWeight - point.bestSet.weight) / spread) * chartHeight),
    })),
  };
}
