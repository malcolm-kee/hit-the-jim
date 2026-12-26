import { resolve } from 'node:path';

import sharp from 'sharp';

import { loadCleanJimSprite } from './generate-icons.mjs';

const BG_COLOR = '#faf7ee'; // --pj-cream (matches app body & theme-color)

// iOS only uses an apple-touch-startup-image when its media query matches the
// device exactly. Keep this list in sync with the links in src/routes/__root.tsx.
const screens = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [360, 780, 3],
  [390, 844, 3],
  [428, 926, 3],
  [393, 852, 3],
  [430, 932, 3],
  [402, 874, 3],
  [420, 912, 3],
  [440, 956, 3],
];

const cleanJim = await loadCleanJimSprite();

// Cache resized Jim sprites per pixel ratio (2x and 3x).
const jimByScale = new Map();
for (const scale of new Set(screens.map(([, , s]) => s))) {
  const targetSize = 140 * scale;
  jimByScale.set(
    scale,
    await sharp(cleanJim)
      .resize(targetSize, targetSize, { fit: 'inside', kernel: 'nearest' })
      .png()
      .toBuffer({ resolveWithObject: true }),
  );
}

await Promise.all(
  screens.map(async ([cssWidth, cssHeight, scale]) => {
    const width = cssWidth * scale;
    const height = cssHeight * scale;
    const jim = jimByScale.get(scale);
    const output = resolve('public', `splash-${width}x${height}.png`);
    await sharp({
      create: { width, height, channels: 4, background: BG_COLOR },
    })
      .composite([
        {
          input: jim.data,
          left: Math.round((width - jim.info.width) / 2),
          top: Math.round((height - jim.info.height) / 2),
        },
      ])
      .png({ palette: true, colours: 64, dither: 0, compressionLevel: 9 })
      .toFile(output);
    console.log(`[splash] ${output}`);
  }),
);
