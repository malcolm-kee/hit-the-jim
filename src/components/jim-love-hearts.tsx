import type { CSSProperties } from 'react';

export interface JimLoveHeart {
  readonly id: number;
  /** Compass angle in degrees (`270` = left, `360` = straight up). */
  readonly angleDeg: number;
  readonly dx: number;
  readonly dy: number;
  readonly startX: number;
  readonly startY: number;
  readonly swayPx: number;
  readonly swayDir: -1 | 1;
  readonly waveDurationMs: number;
  readonly durationMs: number;
  readonly scale: number;
}

const MIN_COMPASS_DEG = 282;
const MAX_COMPASS_DEG = 354;
const WEDGE_COUNT = 4;

function randomBetween(min: number, max: number, rng: () => number): number {
  return min + rng() * (max - min);
}

/**
 * Generates one randomized floating heart particle heading up-and-left
 * (compass `282°..354°`, strictly within the `270°..360°` quadrant).
 *
 * When `previousAngleDeg` is provided, picks from a different wedge along the
 * arc so rapid taps fan out naturally instead of stacking on top of each other.
 */
export function createJimLoveHeart(
  id: number,
  previousAngleDeg?: number | null,
  rng: () => number = Math.random,
): JimLoveHeart {
  const arcSpan = MAX_COMPASS_DEG - MIN_COMPASS_DEG;
  const wedgeSize = arcSpan / WEDGE_COUNT;

  const previousWedge =
    previousAngleDeg != null
      ? Math.min(
          WEDGE_COUNT - 1,
          Math.max(0, Math.floor((previousAngleDeg - MIN_COMPASS_DEG) / wedgeSize)),
        )
      : null;

  const candidateWedges: number[] = [];
  for (let i = 0; i < WEDGE_COUNT; i++) {
    if (i !== previousWedge) candidateWedges.push(i);
  }
  const wedge = candidateWedges[Math.floor(rng() * candidateWedges.length)] ?? 0;

  const wedgeStart = MIN_COMPASS_DEG + wedge * wedgeSize;
  const angleDeg = wedgeStart + rng() * wedgeSize;
  const distance = randomBetween(34, 58, rng);

  // Convert compass angle (0° = up, 270° = left, 360° = up) to CSS (dx, dy)
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const dx = Math.round(Math.cos(rad) * distance);
  const dy = Math.round(Math.sin(rad) * distance);

  return {
    id,
    angleDeg,
    dx,
    dy,
    startX: Math.round(randomBetween(-6, 6, rng)),
    startY: Math.round(randomBetween(-4, 4, rng)),
    swayPx: Math.round(randomBetween(5, 9, rng)),
    swayDir: rng() < 0.5 ? -1 : 1,
    waveDurationMs: Math.round(randomBetween(380, 500, rng)),
    durationMs: Math.round(randomBetween(950, 1180, rng)),
    scale: Number(randomBetween(0.9, 1.2, rng).toFixed(2)),
  };
}

export interface JimLoveHeartsProps {
  readonly hearts: readonly JimLoveHeart[];
  readonly onHeartDone?: (id: number) => void;
}

/**
 * Renders animated 16-bit pixel-art SVG hearts rising in a cartoonish wave
 * from Jim's back. Uses a nested-wrapper layout so directional travel and
 * side-to-side sway stay strictly on the GPU compositor thread.
 */
export function JimLoveHearts({ hearts, onHeartDone }: JimLoveHeartsProps) {
  if (hearts.length === 0) return null;

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-[28%] left-[48%] z-30 overflow-visible"
    >
      {hearts.map((heart) => {
        const travelStyle = {
          '--love-dx': `${heart.dx}px`,
          '--love-dy': `${heart.dy}px`,
          '--love-start-x': `${heart.startX}px`,
          '--love-start-y': `${heart.startY}px`,
          '--love-duration': `${heart.durationMs}ms`,
          '--love-scale': heart.scale,
        } as CSSProperties;

        const waveStyle = {
          '--love-sway': `${heart.swayPx}px`,
          '--love-sway-dir': heart.swayDir,
          '--love-wave-duration': `${heart.waveDurationMs}ms`,
        } as CSSProperties;

        return (
          <span
            key={heart.id}
            data-jim-love-heart={heart.id}
            style={travelStyle}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) {
                onHeartDone?.(heart.id);
              }
            }}
            className="jim-love-travel absolute top-0 left-0 block"
          >
            <span style={waveStyle} className="jim-love-wave block">
              <PixelHeartSvg />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** 9×8 pixel-grid heart matched to Jim's 16-bit character sheet palette. */
function PixelHeartSvg() {
  return (
    <svg
      viewBox="0 0 9 8"
      width="14"
      height="13"
      shapeRendering="crispEdges"
      className="block drop-shadow-[0_1px_0_rgba(27,40,69,0.2)]"
    >
      {/* Espresso outline (#452820) */}
      <path
        fill="#452820"
        d="M1 0h2v1H1zM6 0h2v1H6zM0 1h1v3H0zM3 1h1v1H3zM5 1h1v1H5zM8 1h1v3H8zM4 2h1v1H4zM1 4h1v1H1zM7 4h1v1H7zM2 5h1v1H2zM6 5h1v1H6zM3 6h1v1H3zM5 6h1v1H5zM4 7h1v1H4z"
      />
      {/* Coral heart body (#EE584A) */}
      <path
        fill="#EE584A"
        d="M1 1h2v1H1zM6 1h2v1H6zM1 2h3v1H1zM5 2h3v1H5zM1 3h6v1H1zM2 4h4v1H2zM3 5h2v1H3z"
      />
      {/* Lower-right shading (#C34546) */}
      <path fill="#C34546" d="M7 3h1v1H7zM6 4h1v1H6zM5 5h1v1H5zM4 6h1v1H4z" />
      {/* Top-left pixel glint (#FAA7A3 + #FEFEFE) */}
      <rect x="2" y="1" width="1" height="1" fill="#FEFEFE" />
      <rect x="1" y="2" width="1" height="1" fill="#FAA7A3" />
    </svg>
  );
}
