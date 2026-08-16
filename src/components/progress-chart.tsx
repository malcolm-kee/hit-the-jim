import { useEffect, useMemo, useState } from 'react';

import type { Unit } from '#/domain/types.ts';
import type { ExerciseProgressPoint } from '#/repositories/progress-repository.ts';

const WIDTH = 360;
const HEIGHT = 190;
const LEFT = 42;
const RIGHT = 12;
const TOP = 14;
const BOTTOM = 30;

export function ProgressChart({ points, unit }: { points: ExerciseProgressPoint[]; unit: Unit }) {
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

  return (
    <div className="flex flex-col gap-3">
      <p aria-live="polite" className="min-h-6 text-center text-sm font-medium tabular-nums">
        {selected && pointLabel(selected)}
      </p>
      <div className="overflow-x-auto rounded-lg border bg-card/70 p-2">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full min-w-72"
          role="group"
          aria-label={`Best set weight history in ${unit}. Select a point for its complete value.`}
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
            className="fill-muted-foreground text-[10px]"
          >
            {coordinates.maxWeight}
          </text>
          <text
            x={LEFT - 6}
            y={HEIGHT - BOTTOM + 4}
            textAnchor="end"
            className="fill-muted-foreground text-[10px]"
          >
            {coordinates.minWeight}
          </text>
          <polyline
            points={coordinates.points.map(({ x, y }) => `${x},${y}`).join(' ')}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="text-chart-2"
          />
          {coordinates.points.map(({ point, x, y }) => {
            const selectedPoint = point.workout.id === selected?.workout.id;
            return (
              <circle
                key={point.workout.id}
                cx={x}
                cy={y}
                r={selectedPoint ? 6 : 4.5}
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
                className="cursor-pointer fill-background stroke-chart-2 stroke-[3] outline-none focus:stroke-primary focus:stroke-[5]"
              />
            );
          })}
          <text
            x={LEFT}
            y={HEIGHT - 8}
            textAnchor="start"
            className="fill-muted-foreground text-[10px]"
          >
            {visible[0]!.workout.date}
          </text>
          <text
            x={WIDTH - RIGHT}
            y={HEIGHT - 8}
            textAnchor="end"
            className="fill-muted-foreground text-[10px]"
          >
            {visible.at(-1)!.workout.date}
          </text>
        </svg>
      </div>
      {points.length > 12 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="self-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {showAll ? 'Show recent 12' : `View all ${points.length} workouts`}
        </button>
      )}
    </div>
  );
}

export function Sparkline({ points, unit }: { points: ExerciseProgressPoint[]; unit: Unit }) {
  const coordinates = chartCoordinates(points, 96, 32, 2, 2, 2, 2);
  return (
    <div className="flex shrink-0 flex-col items-end gap-0.5">
      <span className="text-[10px] font-medium text-muted-foreground uppercase">
        Trend ({unit})
      </span>
      <svg viewBox="0 0 96 32" className="h-8 w-24" role="img" aria-label={`${unit} weight trend`}>
        <polyline
          points={coordinates.points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          className="text-chart-2"
        />
        {coordinates.points.map(({ point, x, y }) => (
          <circle key={point.workout.id} cx={x} cy={y} r="2.5" className="fill-chart-2" />
        ))}
      </svg>
    </div>
  );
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
