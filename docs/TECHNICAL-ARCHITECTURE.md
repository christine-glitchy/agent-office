# Technical architecture

As of 2026-12-15 (`c31dbe5`). Owner: Agent 07 (review), Agents 03 and 04 (implementation).

## Stack

| Layer | Technology |
| --- | --- |
| Desktop shell | Tauri 2 (Rust), macOS |
| Backend | Rust: tokio, serde, portable-pty, vt100, regex, uuid, base64, dirs, anyhow; Tauri plugins opener, dialog, notification |
| Frontend | React 19, TypeScript 6, Vite 8; no UI framework; plain CSS with CSS variables |
| World rendering | One HTML canvas, pixel art drawn in code at 16 px per tile, nearest-neighbour scaling |
| Terminal | xterm.js 6 (fit and unicode11 add-ons) |
| Font | Archivo Variable (@fontsource) |
| Tests | Vitest 5 (frontend), `cargo test` (backend) |
| Toolchain | Node 22 (nvm), Rust via rustup |

## Shape of the app

```
Rust backend (src-tauri/src)                         React frontend (src)
  lib.rs   commands, polling loop, menu  ── snapshot (~1 s) ──▶  App.tsx ── ui/* (HUD, dialogs)
  office.rs saved + live state, routing  ◀── invoke(command) ──  api.ts       office/Office.tsx
  pty / orca / cmux   where agents run                                         └─ office/world.ts (canvas)
  status / hooks / brief / transcript / screens / usage / mcp / skills / links      ├─ campus/layout.ts, office/layout.ts
                                                                                    ├─ office/nav.ts (walkability, paths)
                                                                                    └─ office/art.ts, campus/art.ts (pixel art)
```

- The backend owns all state and every side effect. It polls the host (Orca, cmux or its own
  terminals), Claude's hook files and usage, and emits a `snapshot` event about once a second.
- The frontend is a view of the snapshot plus local UI state. It calls backend commands through
  `invoke` (wrapped in `src/api.ts`). The world rebuilds its layout only when the rooms, desk counts,
  theme or departments change, and redraws every animation frame.

## Frontend modules

- `src/App.tsx`: shell, which dialog is open, global keys, the character hand-out.
- `src/ui/`: HUD (top bar, inbox, team), dialogs, Usage, Connections, Screens, Terminal, Settings,
  Character Gallery, Composer.
- `src/office/world.ts`: camera, zoom (whole-pixel levels plus a fit-the-window step), walking,
  interaction focus, the draw list sorted by depth, labels, the activity wall, standees, string
  lights.
- `src/office/nav.ts`: `NavGrid` and `navFor(layout)`; blocked: walls, void, blocking props, desks,
  chairs. Path search used for walking and in tests.
- `src/office/layout.ts`: the `Layout` type and the original office (used by Summer).
- `src/campus/layout.ts`: the IDOLVERSE campus (`campusLayout`), buildings from departments.
- `src/office/art.ts`, `src/campus/art.ts`, `src/campus/font.ts`: all art, drawn in code from the
  theme palette `P` (mutated in place by `setTheme`).
- `src/themes/`: theme definitions, palettes, UI tokens.
- `src/characters/`: the local sprite pack loader, looks.
- `src/office/preview.ts`: mock backend for the browser preview.

## Backend modules

See `AGENT-ARCHITECTURE.md` for agents and routing, and `EXISTING-FUNCTIONALITY.md` for every
command. Persistence is one JSON file, `office.json`, written whole on change.
**(IDOLVERSE, batch 3A)** `game` and `wardrobe` are read leniently, entry by entry where it
matters, so a damaged entry costs only itself; both keep fields from newer builds (`#[serde(flatten)]
extra`). An unreadable file is backed up to `office.json.bad-<unix ms>` before defaults load, and
saving is suspended for the session if that backup fails. Decorations and unlocks: commands
`set_decor` and `open_all_extras`; the shared catalogue `src/game/extras.json` is read by Rust
(`include_str!`) and TypeScript.
**(IDOLVERSE, batch 3B)** `scenery` (lenient, own `extra`) holds seasonal looks, weather and
hemisphere; commands `set_scenery` and `season_arrived(event, date)` (grants an event's items once,
in every game mode, silently; the date must be inside the event window and within 36 h of now).
Seasons and weather are worked out offline in the frontend (`src/campus/season.ts`,
`src/office/weather.ts`, deterministic per local day); art in `season-art.ts` and `weather-art.ts`.
The scene keys the prop cache; weather draws outdoors only, under every status layer, and never
raises the quiet redraw rate.

## Constraints

- **Compatibility**: `Persisted` is only ever extended, with `#[serde(default)]`. Identifiers listed
  in `EXISTING-FUNCTIONALITY.md` §8 stay fixed.
- **Security**: see `EXISTING-FUNCTIONALITY.md` §9. Capabilities: `core:default`,
  `core:window:allow-start-dragging`, `dialog:allow-open`.
- **Performance**: the world redraws every frame; per-frame work must stay small (cache sprites,
  outlines and floors; the floor layer is one pre-rendered canvas).
- **Assets**: the sprite pack (`src/characters/pack/`) is git-ignored and bundled only into local
  builds; the repo on GitHub is public.
- **Build**: the main JS chunk is over 500 kB (a Vite warning, not an error).
- **Platform**: macOS only; the app is unsigned and not notarised.

## Tests

- `src/office/layout.test.ts`: every office size and every campus mix: reachability of desks,
  doors, plots, amenities, every piece of furniture; paths ending in doors; dressing keeps geometry.
- `src/characters/looks.test.ts`: the character hand-out.
- Rust: 56 tests across modules (hooks, usage, office state, briefs, …), 5 ignored.
- Results on 2026-12-15: `tsc` clean; Vitest 2,397 passed (one earlier run that day had 4
  failures that didn't recur: under investigation); `cargo test` 56 passed, 5 ignored.

## Technical debt and risks (to review)

- `src/styles.css` is 3,600 lines; tokens and components could be organised further.
- `world.ts` and `art.ts` are large single modules (about 1,200 lines each).
- The intermittent Vitest failure above.
- The office layout (`office/layout.ts`) and the campus (`campus/layout.ts`) are two layout
  generators; Summer depends on the first.
- No end-to-end tests of the real app; the preview is checked by screenshots.
