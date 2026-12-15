# Spec: Phase 2, second batch (P4, P5, P6)

Approved 2026-12-15 (D35). Full proposals: `docs/DESIGN-SYSTEM.md` (P4, P5, P6, and the visual review's
P2 follow-ups) and `docs/CAMPUS-ENVIRONMENT.md` (C3–C7). This file fixes the split, order and contracts.

## Order and owners (one writer per file)

| Wave | Work | Owner | Files |
| --- | --- | --- | --- |
| 1 | P4 design tokens | Agent 03 | `src/styles.css` (or `src/styles/*.css` after the split below), `src/themes/themes.css` |
| 1 | P5 + P6 art | Agent 02 | `src/campus/art.ts`, `src/themes/palettes.ts` |
| 2 | P5 dreamy dialogs | Agent 03 | CSS, `src/ui/Dialog.tsx`, `src/ui/AgencyBook.tsx`, `src/ui/Toasts.tsx`, other `src/ui/**` for empty states |
| 2 | P6 wiring | Agent 03 | `src/campus/layout.ts`, `src/office/world.ts`, `src/office/layout.test.ts` |

## P4 (Agent 03, wave 1)

- First, a **mechanical split** of `src/styles.css` (3,700+ lines) into `src/styles/*.css` by area
  (base and tokens, HUD, panels, dialogs, world overlays, terminal, …), imported from one entry in the
  **original order**, so the cascade is unchanged. Proof: the built CSS is byte-identical before and
  after the split (compare `dist/assets/*.css`). Separate commit-ready step; report the proof.
- Then the scales from P4 (spacing, radius, type, weights, shadows, motion) as tokens in `:root`, used
  throughout; colour literals replaced by tokens (status tints, `--card` per theme: pearl, not `#fff`).
  Acceptance as in P4. The contrast script must still pass (189 rows).

## P5 and P6 art (Agent 02, wave 1) — contract

All drawn in code, original shapes only (generic stars, moons, hearts), theme palette, whole pixels,
cached per theme like the existing sprites.

- `ornament(kind: "star" | "moon" | "heart"): HTMLCanvasElement` — about 9×9 art px, outlined, for
  dialog headers (shown at 2× or 3× with `image-rendering: pixelated`).
- `emptyArt(kind: "inbox" | "team" | "screens" | "book"): HTMLCanvasElement` — about 32×24 art px small
  pixel vignettes for empty states (e.g. a dozing star on a cloud for an empty inbox).
- **C3** end-wall facade variant inside `facadeTile`, chosen when the wall runs vertically.
- **C5** hallway corridors inside the existing corridor/edge drawing: bordered runner in the building's
  accent, one-pixel skirting, door frames at doorways, and wall details on wall tiles only (poster,
  sconce with a small stepped glow, gold-record frame in the Sound Lab, mirror in the Styling Room),
  placed deterministically from the tile map. No walkable tile changes.
- **C6** lamp-post finials by theme (star or crescent: DREAM, MIDNIGHT; heart: PINK VENOM, EUPHORIA;
  Summer as today); a `moon-bench` prop kind (2×1 tiles, blocking, a crescent-moon bench) in
  `CAMPUS_ART`; a `garlandStar(): HTMLCanvasElement` (small star, ~5×5) for a garland strung like the
  string lights; a faint stepped glow on the lobby's star medallion; a few still four-point sparkles
  on lawn tiles beside paths (more in MIDNIGHT), placed deterministically in the grass drawing.
- **C7** status colours (`#7cb9e0`, `#f07b6b`, `#8fd6a0`, `#e5b567`) removed from decoration: palette
  `rugs`/accent colours instead.
- **C4 support**: palette fields `plate`, `plateEdge`, `plateInk` (pearl or brass by theme) for the
  room-name plates Agent 03 draws.

## P5 (Agent 03, wave 2)

As proposed: paper stays opaque; a soft header wash (paper into a faint accent tint); one radius
(`--r-lg`) and one ink outline on all dialogs; `ornament()` in each dialog head (as a data URL,
re-rendered on theme change); titles in Archivo wide at 750; **all dialogs in one place with a light
~15% theme-tinted scrim** (D34); HUD glass with a faint top-to-bottom gradient; Agency Book earned
Firsts as stickers and empty tour cells as dotted outlines; empty, loading and error states for each
panel using `emptyArt()`; a 0.16 s rise-and-fade for dialogs and toasts (fade or nothing under Reduce
Motion). Escape, focus order and every dialog's content unchanged. Optional P2 follow-up: "1 to sign
in" beside the status chips.

## P6 wiring (Agent 03, wave 2)

- **C4 plates**: room and amenity names on small plates mounted on the wall above each doorway, drawn
  in screen space (like name tags) with the palette's plate colours and Archivo; building names keep
  their pills; a studio's needs-you state keeps its red tag (plates never carry status). When labels
  are compact (below 1.25 CSS px per art px) plates shorten or hide.
- Place a `moon-bench` on the terrace (replacing a bench) and a garland of `garlandStar`s between the
  arch and the stage; the invariants and reachability tests still pass.

## Acceptance (whole batch)

`tsc`, `vitest`, `build` pass; contrast script passes; `layout.test.ts` passes (extended if plates or
props change placement); screenshots of every dialog and the campus at fit and close zoom in all five
themes; nothing moves under Reduce Motion; no per-frame cost added.
