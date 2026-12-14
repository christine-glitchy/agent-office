# Design system

Owner: Agent 01 (Creative Director & UI/UX). This records the design system **as built** on
2026-12-15. Proposed changes go through the Product Owner and `DECISION-LOG.md` before they land here.

## Direction

Dreamy, pastel, playful, polished: a little virtual universe, not a dashboard. Pastel pink,
lavender, powder blue and soft cream; celestial and whimsical touches used sparingly; soft lighting;
crisp pixel art. Status (needs you, working, done) always reads first.

## Themes

Four IDOLVERSE themes on the campus, plus Summer in the original dream house. Every theme defines a
full pixel palette (`src/themes/palettes.ts`) and a full set of UI tokens (`src/themes/themes.css`).

| Theme | Tagline | Swatches | Accent |
| --- | --- | --- | --- |
| PINK VENOM | Bubblegum pink, black lacquer, silver and neon | `#ff4fa3` `#1e1a22` `#c9c5cf` `#f6b3d0` | `#ff3d9a` |
| DREAM (default) | Lavender, pearl, blush and icy blue | `#9d88d0` `#fbf9fe` `#f3b9cf` `#c6def3` | `#8c74d0` |
| EUPHORIA | Soft pink, cream, pastel blue and rose gold | `#f6c6cf` `#fff9f1` `#bcd7ee` `#c48d7e` | `#c48d7e` |
| MIDNIGHT | Deep navy, violet, silver and electric blue | `#1a1c3d` `#7a5cf0` `#c6c9e2` `#3e74ff` | `#3e74ff` |
| SUMMER | The pink dream house, pool and golden retrievers | `#f7b7d2` `#fff4f8` `#f6dc8a` `#ecb86c` | `#c95b8f` |

## UI tokens (CSS variables, per theme on `.app.theme-<id>`)

| Token | Use |
| --- | --- |
| `--ink`, `--ink-2`, `--ink-3` | Text, strongest to quietest |
| `--paper`, `--paper-2` | Dialog and card surfaces |
| `--line` | Hairlines and dividers |
| `--glass`, `--glass-hi`, `--on-glass-2` | Floating bars and panels over the world |
| `--void` | Outside the world |
| `--accent`, `--accent-hi`, `--accent-ink` | Primary buttons and highlights, and text on them |
| `--focus` | Keyboard focus ring |
| `--edge`, `--depth`, `--edge-hi`, `--g-edge`, `--btn-edge`, `--pop`, `--blue` | Button bevels, shadows, small highlights |

`:root` in `src/styles.css` holds the defaults; theme blocks override them.

## Status colours (fixed across themes)

| Meaning | Colour | Also shown by |
| --- | --- | --- |
| Needs you | red `#f07b6b` / tag `#bf3a2c` | "?" or "!" badge, red name tag |
| Working | blue `#7cb9e0` | typing animation, "…" badge |
| Done | green `#8fd6a0` | "✓" badge |
| Usage mid / high | amber `#e5b567` (≥ 75%) / red `#f07b6b` (≥ 90%) | the percentage |

## Typography

- Interface: **Archivo Variable**, falling back to the system sans. Room and building signs: 700
  weight, 9–19 px, scaling with zoom. Name tags 11 px (9 px at the whole-campus zoom).
- Code and terminals: `ui-monospace, "SF Mono", Menlo, monospace`.
- Pixel text in the world: the 3×5 pixel font (`src/campus/font.ts`), for the logo and the activity
  wall.

## Pixel art

- 16 px per tile; figures about 40 px tall (the user's pack) or 18×26 (drawn figures).
- One-pixel dark outline round every sprite (`outlined`), colour from the palette's `outline`.
- Drawn in code from the palette `P`, so every theme repaints everything. Flowers and some materials
  (maple floor, gold, glass) keep their own colours in every theme.
- Whole-pixel zoom levels (2, 3, 4, 5, 6, 8 device pixels per art pixel), plus one fit-the-window
  step below the smallest.

## Motion

Gentle and optional. Typing, waving, the activity wall's blinking LIVE dot and pulsing lights, and
the string lights' twinkle all stop when Reduce Motion is on (`calm` in the world;
`prefers-reduced-motion` blocks in `styles.css`).

## Accessibility baseline

Keyboard for everything (see `EXISTING-FUNCTIONALITY.md` §7); visible focus; Escape closes; status
never by colour alone; WCAG AA contrast as the target (not yet audited across all themes, see the
roadmap).

## Open design work (proposals, not decisions)

- A contrast audit of every theme's text and status colours.
- Spacing and radius scales written down as tokens (today they're values in `styles.css`).
- "Celestial" details and soft gradients for the dreamy direction, balanced against crisp pixel art.
