import type { JimHomeAftermathProp } from '#/domain/jim-surprises.ts';
import { cn } from '#/lib/utils.ts';

export const PLUSH_MOUSE_SPRITE_SRC = '/jim/plush-mouse.webp';

/**
 * Diagonal 16-bit pixel claw scratches matched to Jim's character-sheet palette
 * (`#452820` ink, `#EE584A` coral, `#FFF2DF` highlight) for the "Risk it" surprise.
 */
export function PixelClawScratchesSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 20"
      width="32"
      height="27"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={cn('block', className)}
    >
      {/* Slash 1 */}
      <path
        fill="#452820"
        d="M2 1h2v2H2zM4 3h2v2H4zM6 5h2v2H6zM8 7h2v2H8zM10 9h2v2h-2zM12 11h2v2h-2z"
      />
      <path fill="#EE584A" d="M3 2h1v1H3zM5 4h1v1H5zM7 6h1v1H7zM9 8h1v1H9zM11 10h1v1h-1z" />
      <rect x="4" y="2" width="1" height="1" fill="#FFF2DF" />
      <rect x="6" y="4" width="1" height="1" fill="#FFF2DF" />
      {/* Slash 2 (center, longest) */}
      <path
        fill="#452820"
        d="M7 1h2v2H7zM9 3h2v2H9zM11 5h2v2h-2zM13 7h2v2h-2zM15 9h2v2h-2zM17 11h2v2h-2zM19 13h2v2h-2z"
      />
      <path
        fill="#EE584A"
        d="M8 2h1v1H8zM10 4h1v1h-1zM12 6h1v1h-1zM14 8h1v1h-1zM16 10h1v1h-1zM18 12h1v1h-1z"
      />
      <rect x="9" y="2" width="1" height="1" fill="#FFF2DF" />
      <rect x="11" y="4" width="1" height="1" fill="#FFF2DF" />
      {/* Slash 3 */}
      <path fill="#452820" d="M3 8h2v2H3zM5 10h2v2H5zM7 12h2v2H7zM9 14h2v2H9zM11 16h2v2h-2z" />
      <path fill="#EE584A" d="M4 9h1v1H4zM6 11h1v1H6zM8 13h1v1H8zM10 15h1v1h-1z" />
      <rect x="5" y="9" width="1" height="1" fill="#FFF2DF" />
    </svg>
  );
}

/** Grey plush toy mouse sprite matched to the exact mouse palette in `surprise-gift.webp`. */
export function PlushMouseImg({ className }: { className?: string }) {
  return (
    <img
      src={PLUSH_MOUSE_SPRITE_SRC}
      alt=""
      aria-hidden="true"
      width={80}
      height={36}
      decoding="async"
      className={cn('jim-perch-img block h-auto w-[36px] select-none', className)}
    />
  );
}

export interface HomeAftermathPropViewProps {
  readonly prop: JimHomeAftermathProp;
}

/**
 * Renders the day-long aftermath prop beside `stretch` Jim on Home's Start workout card.
 * Positioned just left of Jim so it never overlaps Jim's pettable hitbox or the button label.
 */
export function HomeAftermathPropView({ prop }: HomeAftermathPropViewProps) {
  switch (prop) {
    case 'plush-mouse':
      return (
        <div
          aria-hidden="true"
          data-jim-aftermath-prop="plush-mouse"
          className="pointer-events-none absolute top-0 right-[114px] z-20 -translate-y-[92%] select-none"
        >
          <PlushMouseImg />
        </div>
      );
    case 'claw-scratches':
      return (
        <div
          aria-hidden="true"
          data-jim-aftermath-prop="claw-scratches"
          className="pointer-events-none absolute top-0 right-[114px] z-20 -translate-y-[94%] select-none"
        >
          <PixelClawScratchesSvg className="h-[24px] w-[28px]" />
        </div>
      );
  }
}
