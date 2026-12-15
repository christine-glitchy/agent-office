# Spec: Phase 2, first batch (P1, P2, P3)

Approved 2026-12-15 (D34). The full proposals are in `docs/DESIGN-SYSTEM.md` ("Phase 2 proposal")
and `docs/CAMPUS-ENVIRONMENT.md` (C1, C2); this file fixes the split and the contracts.

## Who does what

| Work | Owner | Files |
| --- | --- | --- |
| P1 contrast and status tokens | Agent 03 | `src/themes/themes.css`, `src/styles.css`, `src/office/world.ts` (status colours from one shared constant), `src/ui/**` where status classes are used |
| P2 calmer top bar | Agent 03 | `src/ui/Hud.tsx`, `src/ui/Usage.tsx`, `src/styles.css` (HUD) |
| P3 sky and glow **art** | Agent 02 | `src/campus/art.ts`, `src/themes/palettes.ts` |
| P3 sky and glow **drawing** | Agent 03 | `src/office/world.ts` |

## Decisions applied

- Filled buttons and selected states use a new per-theme `--accent-strong` (white label ≥ 4.5:1);
  `--accent` and the theme swatches stay.
- One set of status colours (the world's): `--needs`, `--working`, `--done` for dots, meters and the
  world, plus `--needs-ink`, `--working-ink`, `--done-ink` for text on paper. "Working" is blue in every
  theme. The world reads the same values from one TypeScript constant.
- Usage chip: below 1600 px wide it shortens (e.g. "47% · 37m"); the full D18 wording stays in its
  tooltip and panel.
- Wordmark: a small pixel star plus "IDOLVERSE" in Archivo's wide width (already imported in
  `src/main.tsx`). No new font or dependency.
- Sky: a fixed mood per theme (not the time of day). Stars twinkle slowly by default on the existing
  low-rate idle tick; still under Reduce Motion (`calm`).

## P3 art contract (`src/campus/art.ts`)

- New palette fields for every theme, Summer included: `sky` (top), `skyHi` (horizon), `star`,
  `moon`.
- `skyArt(w: number, h: number, phase: number): HTMLCanvasElement`: a sky `w` × `h` **art pixels**,
  a vertical banded (stepped, not smooth) gradient from `sky` to `skyHi`, a fixed, deterministic field
  of 1–2 px stars, and a crescent moon near a top corner. `phase` 0–3 picks one of four twinkle
  frames (a few stars brighter or dimmer); phase 0 is the still frame used under Reduce Motion.
  Cached per theme, size and phase; drawn with one `drawImage`.
- `lampGlow(): HTMLCanvasElement`: a soft, stepped (2–3 bands), translucent warm glow to sit on the
  ground under a lamp post, about 3 × 2 tiles. `bulbGlow(): HTMLCanvasElement`: a tiny halo for string-
  light bulbs. Both palette-tinted and cached per theme.

## P3 drawing (`src/office/world.ts`)

- The sky fills the whole window behind the map (in screen space, scaled to whole art pixels at the
  current scale, so it stays crisp), replacing the flat void; it is drawn once per frame from the
  cache. Phase advances on the idle tick (about 1 step per second); `calm` holds phase 0.
- Lamp and bulb glows are drawn on the ground under lamp posts and along string lights, **under**
  people, name tags, badges and the activity wall, never over them.
- No per-frame gradients or allocations; quiet-frame cost unchanged within noise.

## Acceptance

- The contrast script (`/private/tmp/claude-501/-Users-Christine/ab1e0ec0-7001-4e5b-8ddd-b59da426ef61/scratchpad/contrast.py`) passes every row in all five themes.
- The same three status colours in the HUD, dialogs and world.
- No wrapping in the top bar at 1280, 1512 and 1728 px wide in every theme; status counts are the
  strongest text in the bar; every control keeps its label and a 24 px target.
- All five themes screenshotted at fit and zoomed in; still under Reduce Motion; `tsc`, `vitest` and
  `build` pass.
