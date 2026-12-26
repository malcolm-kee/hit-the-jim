# Jim — 16-Bit Pixel-Art Character Sheet

Source-of-truth guide for generating new **Jim** sprites that stay visually consistent with the existing cast in [`public/jim/`](../../public/jim).

![Jim 16-bit turnaround character sheet](./character-sheet.png)

## Reference Assets (Always Attach When Generating)

To avoid both **character drift** (text-only prompts) and **grid bleeding** (sheet-only prompts), pass:

1. **Master turnaround sheet:** [`docs/jim/character-sheet.png`](./character-sheet.png) — spatial truth for front, 3/4, side, back, expressions, and the 12-color palette.
2. **One single-pose anchor** matching the closest silhouette:
   - Upright / seated / lifting poses → [`docs/jim/anchors/sit.png`](./anchors/sit.png)
   - Horizontal / resting / stretching poses → [`docs/jim/anchors/stretch.png`](./anchors/stretch.png)

> Keep source PNGs under `docs/jim/` (never `public/`), so Workbox in `scripts/build-sw.mjs` does not precache large authoring files into PWA storage.

---

## Visual Invariants (Do Not Drift)

| Trait                          | Locked Rule                                                                                                                                                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Style & density**            | Chunky 16-bit / GBA pixel art (~44–64 logical pixels tall for upright poses, ~56–76 logical pixels wide for horizontal poses). Crisp square pixels, **no** anti-aliasing, **no** smooth gradients, **no** airbrushed blur.        |
| **Outline & shading**          | 1-logical-pixel warm dark-brown outline (`#452820`, never pure `#000000`). Flat 2-tone cel pixel shading (base + 1 shadow).                                                                                                       |
| **Proportions**                | Chubby, compact calico cat (~2 heads tall chibi silhouette).                                                                                                                                                                      |
| **Head markings (asymmetric)** | **Brown patch** over Jim's right ear & brow (viewer's left when facing front); **orange patch** over Jim's left ear & brow (viewer's right when facing front); cream-white center blaze between ears. Flip properly in back view. |
| **Signature headband**         | Coral-red cloth headband worn across the forehead just under the ears, **knotted in a bow on Jim's left side** (viewer's right when facing front; viewer's left in back view).                                                    |
| **Body & tail markings**       | Warm cream base coat; large brown upper-back saddle bordered by orange patches; small brown oval spot on the side flank; small orange leg spots; banded orange-and-brown tail with a **cream-white tip**.                         |
| **Face**                       | Tiny 1–2 px pink nose, `:3` cat mouth (or small open `"o"` when panting), crisp pink pixel-block cheek blush, 2 short pixel whiskers per cheek. Expressions: happy `^ ^`, straining `> <`, sleeping `u u`.                        |
| **Gym props**                  | Matte charcoal-grey iron plates + silver bar with `#452820` pixel outlines.                                                                                                                                                       |

---

## 12-Color Palette

| Role                         | Base Hex  | Shadow / Accent Hex              |
| ---------------------------- | --------- | -------------------------------- |
| **Ink outline**              | `#452820` | —                                |
| **Cream fur**                | `#FFF2DF` | `#EED5B7` (warm tan shadow)      |
| **Calico brown**             | `#A36C4E` | `#7A4638`                        |
| **Calico orange**            | `#F3A459` | `#DF7541`                        |
| **Coral headband**           | `#EE584A` | `#C34546`                        |
| **Blush / nose / inner ear** | `#FAA7A3` | —                                |
| **Sweat / sleep bubble**     | `#D0F0EF` | `#FEFEFE` (pure white highlight) |

---

## Modular Prompt Templates

### 1. New Static Pose (3-Block Template)

Attach `docs/jim/character-sheet.png` + the closest single-pose anchor (`anchors/sit.png` or `anchors/stretch.png`), then fill in **Block 2**:

```text
Generate a SINGLE ISOLATED chunky 16-bit pixel-art sprite of Jim matching the exact
character design, 12-color palette, chunky pixel scale (~48-64 logical pixels), and
1-logical-pixel dark-brown outline (#452820) of the attached character sheet and anchor.

[BLOCK 1 — LOCKED IDENTITY]
Chubby compact calico cat (~2 heads tall): warm cream fur (#FFF2DF) with tan shading
(#EED5B7), brown patch on viewer's left ear/brow, orange patch on viewer's right ear/brow,
white center forehead blaze, coral-red headband (#EE584A) tucked under the ears and knotted
on viewer's right, brown saddle + orange flank patches + small brown side spot, banded
orange-and-brown tail with cream-white tip, crisp pink pixel-block cheek blush, no
anti-aliasing, no soft gradients.

[BLOCK 2 — POSE & ACTION]
<Describe exact pose, expression, and any gym prop here.>

[BLOCK 3 — TECHNICAL FRAMING]
SINGLE isolated sprite centered with generous margin — DO NOT generate a sheet, grid, or
multiple poses. Strict 0-degree flat 2D horizontal ground plane so paws/belly/props sit on
the same horizontal baseline without floating limbs. Background: completely flat, solid pure
bright chroma green (#00FF00) with NO shadow, NO floor line, NO sparkles, NO text.
```

### 2. Second Animation Frame (Frame-to-Frame Edit)

Always generate animated loops (e.g., `flop-0` → `flop-1`, `doze-0` → `doze-1`) by **editing frame 0 directly** instead of generating frame 1 from scratch:

```text
Create FRAME 1 of a 2-frame loop by making a MINIMAL PIXEL-EXACT EDIT to the attached
frame 0 sprite. Keep Jim in the EXACT SAME position, canvas framing, chunky 16-bit pixel
grid, colors, markings, paws, ground line, and flat #00FF00 background so 2-frame playback
never jitters. ONLY change: <1-2 small localized changes, e.g. open panting "o" mouth and
1-pixel back/tail breath lift>.
```

---

## Export & Integration Checklist

1. **Chroma-key cleanup:** Remove `#00FF00` (including enclosed pockets, e.g. under a barbell), strip/despill 1–2 px green edge fringe, and drop tiny isolated speckles.
2. **Crop & align:**
   - Static poses: tight bounding box with small transparent padding.
   - Multi-frame poses: compute the **union bounding box** across all frames so playback never shifts or jitters.
3. **Resize & export:** Downscale with **nearest-neighbor** (`kernel: nearest`) to runtime width (`160px` for compact poses like `sit`, `200px` for wide poses) and save as **lossless WebP** under `public/jim/<pose>.webp`.
4. **Measure `surfaceY`:** Record the normalized `0..1` Y coordinate where paws/belly meet the host border (typically `0.92–0.96`).
5. **Register & verify:**
   - Add the pose to `JIM_SPRITES` in [`src/domain/jim-sprites.ts`](../../src/domain/jim-sprites.ts) with exact `frameWidth`, `frameHeight`, `surfaceY`, `fps`, and `displayWidth`.
   - `scripts/build-sw.mjs` precaches `public/jim/*.webp` automatically on `pnpm build`.
   - Run `pnpm test && pnpm typecheck && pnpm build`.
