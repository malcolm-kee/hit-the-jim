import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import sharp from 'sharp';

const SOURCE_SPRITE = resolve('docs/jim/anchors/sit.png');
const BG_COLOR = '#faf7ee'; // --pj-cream (matches app body & theme-color)
const ICON_RADIUS_RATIO = 104 / 512;

/**
 * Loads the high-res Jim anchor sprite, trims transparent margins, and neutralizes
 * any faint leftover chroma-key green edge pixels so icons stay crisp at every size.
 */
export async function loadCleanJimSprite() {
  const { data, info } = await sharp(SOURCE_SPRITE)
    .trim()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const a = out[i + 3];
    if (a > 0 && g > r + 15 && g > b + 15) {
      out[i + 1] = Math.max(r, b);
    }
  }

  return sharp(out, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer();
}

async function renderIconPng(jimBuffer, { size, spriteScale, rounded = false, offsetY = 0 }) {
  const targetSprite = Math.round(size * spriteScale);
  const jim = await sharp(jimBuffer)
    .resize(targetSprite, targetSprite, { fit: 'inside', kernel: 'nearest' })
    .png()
    .toBuffer({ resolveWithObject: true });

  const left = Math.round((size - jim.info.width) / 2);
  const top = Math.round((size - jim.info.height) / 2) + offsetY;

  const pngOptions = { palette: true, colours: 64, dither: 0, compressionLevel: 9 };

  const composed = await sharp({
    create: { width: size, height: size, channels: 4, background: BG_COLOR },
  })
    .composite([{ input: jim.data, left, top }])
    .png(pngOptions)
    .toBuffer();

  if (!rounded) {
    return composed;
  }

  const rx = Math.round(size * ICON_RADIUS_RATIO);
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><rect width="${size}" height="${size}" rx="${rx}" ry="${rx}" fill="#ffffff"/></svg>`,
  );

  return sharp(composed)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png(pngOptions)
    .toBuffer();
}

/**
 * Packs multiple PNG buffers into a standard multi-size Windows .ico container.
 */
function packIco(entries) {
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + dirEntrySize * entries.length;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: ICO
  header.writeUInt16LE(entries.length, 4);

  const dirBuffers = entries.map(({ size, data }) => {
    const dir = Buffer.alloc(dirEntrySize);
    dir.writeUInt8(size >= 256 ? 0 : size, 0);
    dir.writeUInt8(size >= 256 ? 0 : size, 1);
    dir.writeUInt8(0, 2); // palette color count
    dir.writeUInt8(0, 3); // reserved
    dir.writeUInt16LE(1, 4); // color planes
    dir.writeUInt16LE(32, 6); // bits per pixel
    dir.writeUInt32LE(data.length, 8);
    dir.writeUInt32LE(offset, 12);
    offset += data.length;
    return dir;
  });

  return Buffer.concat([header, ...dirBuffers, ...entries.map((entry) => entry.data)]);
}

/**
 * Emits a compact pure-vector pixel-art SVG favicon by downsampling Jim to his
 * ~60px logical grid, palette-quantizing to remove JPEG/render noise, and
 * grouping horizontal runs per fill color into SVG <path> commands.
 */
async function renderVectorFaviconSvg(jimBuffer) {
  const quantizedPng = await sharp(jimBuffer)
    .resize(60, 61, { fit: 'inside', kernel: 'nearest' })
    .png({ palette: true, colours: 24, dither: 0 })
    .toBuffer();

  const { data, info } = await sharp(quantizedPng)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pathsByColor = new Map();
  const hex = (n) => n.toString(16).padStart(2, '0');

  for (let y = 0; y < info.height; y++) {
    let x = 0;
    while (x < info.width) {
      const idx = (y * info.width + x) * 4;
      if (data[idx + 3] < 128) {
        x++;
        continue;
      }
      const color = `#${hex(data[idx])}${hex(data[idx + 1])}${hex(data[idx + 2])}`;
      let run = 1;
      while (x + run < info.width) {
        const nextIdx = (y * info.width + x + run) * 4;
        if (data[nextIdx + 3] < 128) break;
        const nextColor = `#${hex(data[nextIdx])}${hex(data[nextIdx + 1])}${hex(data[nextIdx + 2])}`;
        if (nextColor !== color) break;
        run++;
      }
      let segments = pathsByColor.get(color);
      if (!segments) {
        segments = [];
        pathsByColor.set(color, segments);
      }
      segments.push(`M${x} ${y}h${run}v1h-${run}z`);
      x += run;
    }
  }

  const padding = 6;
  const viewSize = Math.max(info.width, info.height) + padding * 2;
  const offsetX = Math.round((viewSize - info.width) / 2);
  const offsetY = Math.round((viewSize - info.height) / 2);
  const rx = Math.round(viewSize * ICON_RADIUS_RATIO);

  const paths = [...pathsByColor.entries()]
    .map(([color, segments]) => `    <path fill="${color}" d="${segments.join('')}"/>`)
    .join('\n');

  return `<svg viewBox="0 0 ${viewSize} ${viewSize}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
  <rect width="${viewSize}" height="${viewSize}" rx="${rx}" fill="${BG_COLOR}"/>
  <g transform="translate(${offsetX} ${offsetY})">
${paths}
  </g>
</svg>
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const jim = await loadCleanJimSprite();

  const targets = [
    // iOS Home Screen icon: opaque full-bleed square (iOS applies its own squircle mask
    // and fills transparent corners with black).
    {
      file: 'apple-touch-icon.png',
      data: await renderIconPng(jim, { size: 180, spriteScale: 0.76, rounded: false }),
    },
    // Standard PWA icons (rounded Pocket Jim tile).
    {
      file: 'pwa-192x192.png',
      data: await renderIconPng(jim, { size: 192, spriteScale: 0.78, rounded: true }),
    },
    {
      file: 'pwa-512x512.png',
      data: await renderIconPng(jim, { size: 512, spriteScale: 0.78, rounded: true }),
    },
    // Maskable PWA icon: full-bleed opaque square with Jim comfortably inside the
    // 80% circular safe zone so Android adaptive masks never clip his ears, dumbbell, or tail.
    {
      file: 'pwa-maskable-512x512.png',
      data: await renderIconPng(jim, { size: 512, spriteScale: 0.6, rounded: false, offsetY: -4 }),
    },
    // Scalable pixel-art SVG favicon.
    {
      file: 'favicon.svg',
      data: await renderVectorFaviconSvg(jim),
    },
  ];

  // Multi-size ICO favicon (16, 24, 32, 48).
  const icoSizes = [16, 24, 32, 48];
  const icoEntries = await Promise.all(
    icoSizes.map(async (size) => ({
      size,
      data: await renderIconPng(jim, { size, spriteScale: 0.82, rounded: true }),
    })),
  );
  targets.push({ file: 'favicon.ico', data: packIco(icoEntries) });

  await Promise.all(
    targets.map(async ({ file, data }) => {
      const output = resolve('public', file);
      await writeFile(output, data);
      const bytes = typeof data === 'string' ? Buffer.byteLength(data) : data.length;
      console.log(`[icon] ${output} (${(bytes / 1024).toFixed(1)} KiB)`);
    }),
  );
}
