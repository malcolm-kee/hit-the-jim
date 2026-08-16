import { resolve } from 'node:path';

import sharp from 'sharp';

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

function splashSvg(width, height, scale) {
  const tileSize = 148 * scale;
  const x = (width - tileSize) / 2;
  const y = (height - tileSize) / 2;
  const radius = 30 * scale;

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"
      xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" fill="#e7f3ec"/>
      <g transform="translate(${x} ${y}) scale(${tileSize / 512})">
        <rect width="512" height="512" rx="${(radius * 512) / tileSize}" fill="#173a40"/>
        <rect x="110" y="181" width="26" height="150" rx="13" fill="#4fb8b2"/>
        <rect x="376" y="181" width="26" height="150" rx="13" fill="#4fb8b2"/>
        <rect x="144" y="201" width="30" height="110" rx="13" fill="#f3faf5"/>
        <rect x="338" y="201" width="30" height="110" rx="13" fill="#f3faf5"/>
        <rect x="170" y="238" width="172" height="36" rx="14" fill="#f3faf5"/>
      </g>
    </svg>`;
}

await Promise.all(
  screens.map(async ([cssWidth, cssHeight, scale]) => {
    const width = cssWidth * scale;
    const height = cssHeight * scale;
    const output = resolve('public', `splash-${width}x${height}.png`);
    await sharp(Buffer.from(splashSvg(width, height, scale)))
      .png()
      .toFile(output);
    console.log(`[splash] ${output}`);
  }),
);
