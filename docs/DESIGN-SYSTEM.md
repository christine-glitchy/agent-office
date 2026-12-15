# Design system

Owner: Agent 01 (Creative Director & UI/UX). This records the design system **as built** on
2026-12-15, including Phase 2's first batch (P1–P3, D34, commit `3e5da8a`) and second batch (P4–P6,
D35, commits `7113ae3`..`6e94000`). Proposed changes go
through the Product Owner and `DECISION-LOG.md` before they land here.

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
| `--ink`, `--ink-2`, `--ink-3` | Text, strongest to quietest. All three pass 4.5:1 on `--paper` and `--paper-2` |
| `--paper`, `--paper-2` | Dialog and card surfaces |
| `--line` | Hairlines and dividers |
| `--glass`, `--glass-hi`, `--on-glass`, `--on-glass-2` | Floating bars and panels over the world, and text on them (`--on-glass-2` is `--on-glass` at 80%) |
| `--void` | Outside the world (now under the sky; still the canvas's fallback) |
| `--accent`, `--accent-hi` | Decoration and theme identity only: swatches, signs, highlights. Not for text or filled buttons |
| `--accent-strong`, `--accent-strong-hi`, `--accent-ink` | Filled (primary) buttons and their hover, selected outlines and selected text; `--accent-ink` (white) on them |
| `--accent-on-glass` | Accent as text on glass: the Team list's building heads, the wordmark star |
| `--btn-line` | Ghost-button outlines (3:1 on paper) |
| `--focus` | Keyboard focus ring (2 px outline, 2 px offset; 3:1 on paper, `--paper-2` and glass) |
| `--edge`, `--depth`, `--edge-hi`, `--g-edge`, `--btn-edge`, `--pop` | Button bevels, shadows, small highlights |
| `--blue` | Legacy name: now only link text in briefs and the links box; fails in four themes (see "Visual acceptance review", P1 tweak 3) |

`:root` in `src/styles/base.css` holds the defaults (since P4, `src/styles.css` is only the entry
that imports `src/styles/*.css` in the original order); theme blocks in `src/themes/themes.css`
override them.

Per-theme values added or changed by P1:

| Token | PINK VENOM | DREAM | EUPHORIA | MIDNIGHT | SUMMER | `:root` |
| --- | --- | --- | --- | --- | --- | --- |
| `--ink-3` | `#726878` | `#71678b` | `#846468` | `#626693` | `#8c5f79` | `#6f6878` |
| `--accent-strong` | `#cc0062` | `#7153c5` | `#965645` | `#0a4fff` | `#b23b73` | `--ink` |
| `--accent-strong-hi` | `#b80058` | `#6248b4` | `#844b3c` | `#0042e0` | `#9e3366` | `#3b3446` |
| `--accent-on-glass` | `#ff66af` | `#d1c8ec` | `#e0c3bb` | `#7098ff` | `#e7b6cd` | `--on-glass` |
| `--btn-line` | `#827e83` | `#898398` | `#958284` | `#7a7c92` | `#9c7e8f` | `#8b8494` |
| `--focus` | `#e60068` | `#3a8ae6` | `#2d8dde` | `#007bab` | `#0090e8` | `#2f78b0` |
| `--glass` | unchanged | `rgba(60,53,87,.86)` | `rgba(72,54,57,.88)` | unchanged | `rgba(80,50,68,.9)` | |

Contrast (script re-run 2026-12-15 after P1): 159 of 159 rows pass in all five themes; white on
`--accent-strong` is 5.6–5.9:1. One pair the script doesn't yet cover still fails (link
text, see "Visual acceptance review").

### Scales and shared tokens (P4, as built)

Built in D35 (`b674721`). All in `:root` (`src/styles/base.css`) and used throughout `src/styles/`;
use a token, never a raw value, in new CSS. Colour literals outside `:root` and the theme blocks are
down from 60 to one (an alpha-only mask colour). Values snap to the nearest step (1 px at most).

| Scale | Tokens |
| --- | --- |
| Spacing | `--s-1` 2, `--s-2` 4, `--s-3` 8, `--s-4` 12, `--s-5` 16, `--s-6` 24 px; half steps `--s-2h` 6, `--s-3h` 10 px |
| Radius | `--r-sm` 4, `--r-md` 8, `--r-lg` 12 (every dialog), `--r-pill` 999 px |
| Type size | `--t-xs` 11, `--t-sm` 12, `--t-md` 13.5 (body), `--t-lg` 15, `--t-xl` 19, `--t-display` 24 px |
| Weight | `--w-regular` 500, `--w-semi` 650, `--w-bold` 750 |
| Depth | `--press` 2 px (a raised box's under-edge), `--press-hi` 3 px (on hover) |
| Shadows (on `.app`) | `--shadow-press` = `0 var(--press) 0 var(--depth)`; `--shadow-float` = press plus `0 12px 28px` ink at 16% (HUD pills, menus); `--shadow-pop` = the theme's `--pop` (dialogs) |
| Motion | `--dur-fast` 0.08 s (hover), `--dur` 0.16 s (dialogs, toasts, scrim), `--dur-slow` 0.3 s; `--ease-soft` `cubic-bezier(0.2, 0.8, 0.3, 1)` |

Colour tokens added by P4 and P5:

| Token | Value | Use |
| --- | --- | --- |
| `--card` | PINK VENOM `#fffafc`, DREAM `#fbf9fe`, EUPHORIA `#fffcf8`, MIDNIGHT `#fbfcff`, Summer `#fffbfd`, `:root` `#fffdf8` | The theme's pearl: cards, ghost buttons, menus and inputs on paper (was `#fff`) |
| `--on-fill` | `#ffffff` | Text and outlines on a filled colour (status fill, area chip, the dark 3D button) |
| `--needs-fill`, `--done-fill` | `color-mix(--needs 18%, --card)`, `color-mix(--done 22%, --card)` (on `.app`, so they follow the theme) | Needs-you and done cards in dialogs (were `#fce6e2`, `#e6f3ea`) |
| `--needs-edge`, `-line`, `-wash`, `-ring`, `-tint`; `--done-edge`, `-tint`; `--working-fill`, `-edge`, `-wash`, `-tint`; `--warn-ink`, `-fill`, `-edge` | fixed (`:root`) | Status tints round those cards and chips |
| `--chosen-fill`, `--drop-fill`, `--portrait`, `--kind-*`, `--skill-*` | fixed | A chosen answer, a file held over the message box, portraits, link kinds, a named skill |
| `--wash-1`…`--wash-4`, `--wash-line(-hi)`, `--veil`, `--on-glass-3`, `--needs-on-glass`, `--done-on-glass`, `--warn-on-glass`, `--glass-hover`, `--shade`, `--vignette` | fixed | White washes, quiet text and status text on the dark glass |
| `--ink-wash` | `color-mix(--ink 7%, transparent)` | A faint ink tint on paper |
| `--scrim` | `color-mix(--ink 15%, transparent)` | Behind every dialog (P5). Deliberately light: barely visible on DREAM and on the dark themes' skies; the dialog's `--pop` shadow does the separating |
| `--head-wash` | `color-mix(--accent 7%, --paper)` | Top of a dialog head's wash (to `--paper` at the bottom) |
| `--glass-sheen` | `linear-gradient(to bottom, --glass-hi at 50%, transparent 75%)` | A faint sheen from the top on the HUD's glass (bar, pills, panels, toasts, hint) |

Contrast after P4 and P5 (the developer's runs, read by Agent 01): the 189-row script passes 189/189,
plus 54 rows for text on `--card` and the fills (P4) and 96 for the head wash, the sheen and empty
states (P5), all passing. Tightest: `--ink-3` on the `:root` head wash, 4.54:1.

## Status colours (one set, the same in every theme)

Built in P1 (D34). The CSS tokens live in `:root` (`src/styles.css`); the world reads the same
values from `STATUS` in `src/themes/status.ts`, and `src/themes/status.test.ts` keeps the two in step.

| Meaning | Dots, meters, the world | Text on paper | Also shown by |
| --- | --- | --- | --- |
| Needs you | `--needs` `#f07b6b`; tag and badge fill `--needs-tag` `#bf3a2c` | `--needs-ink` `#b23a2e` | "?" or "!" badge, red name tag, "need you" text |
| Working | `--working` `#7cb9e0` | `--working-ink` `#2b6d93` | typing animation, "…" badge, "working" text |
| Done | `--done` `#8fd6a0`; badge fill `#2f7350` | `--done-ink` `#2f7350` | "✓" badge |
| Usage mid / high | `--usage-mid` `#e5b567` (≥ 75%) / `--needs` (≥ 90%) | | the percentage |
| Error on glass | | `--error-on-glass` `#ffb4a8` (on glass) | the message |

"Working" is blue in every theme. `--red` and `--green` remain as aliases of `--needs-ink` and
`--done-ink`. The needs-you and done card fills in dialogs are themed since P4 (`--needs-fill`,
`--done-fill`, above).

In the top bar the status chips come first and are the strongest text there: `--on-glass` at
12.5 px / 650, a status dot, and for "need you" a red-tinted chip (`rgba(240,123,107,.16)` fill,
`.45` edge).

## Typography

- Interface: **Archivo Variable**, falling back to the system sans. Room and building signs: 700
  weight, 9–19 px, scaling with zoom. Name tags 11 px (9 px at the whole-campus zoom).
- Wordmark: a small pixel star (`--accent-on-glass`) plus "IDOLVERSE" in Archivo's wide width
  (`font-stretch: 125%`, from the bundled width axis; no new font), 13 px, weight 760, tracking
  0.06 em.
- Top bar: status chips 12.5 px / 650 in `--on-glass`; navigation pills 560 in `--on-glass-2`,
  rising to `--on-glass` on hover, focus and when open. Nothing in the bar wraps.
- Usage chip: below 1600 px wide it shortens to "47% · 37m"; the full D18 wording ("Session 47% ·
  resets 16:14 (in 37m)", week and Fable) is in its tooltip and panel, and shows in full from 1600 px.
- Dialog titles (P5): Archivo wide (`font-stretch: 125%`) at `--w-bold` 750, no tracking, like the
  wordmark.
- Room and amenity plates on the campus (P6): Archivo 650, 11–14 px with zoom (8.5 px when labels
  are compact; see the P4–P6 review, tweak P6-1).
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

## Sky and light (P3, as built)

- **Sky:** `skyArt(w, h, phase)` in `src/campus/art.ts`, drawn by `world.ts` with one `drawImage` in
  screen space at whole art pixels, in place of the flat `--void`. Stepped bands from the palette's
  `sky` (top) to `skyHi` (bottom) with a one-row checker where bands meet; a seeded field of 1 px
  stars and 3 × 3 sparkles, thinning toward the bottom and denser on darker skies; a crescent moon
  (radius 6 art px, faint halo) near the top right. Cached per theme and size; four twinkle frames.

  | Theme | `sky` → `skyHi` | `star` | `moon` |
  | --- | --- | --- | --- |
  | PINK VENOM | `#141018` → `#2c1828` | `#ff8cc0` | `#d9d4de` |
  | DREAM | `#8579ad` → `#cfa7bf` | `#f7f2fc` | `#fbf7ff` |
  | EUPHORIA | `#a3bdd6` → `#ead6c8` | `#fbe3d6` | `#fffaf2` |
  | MIDNIGHT | `#060716` → `#1c1846` | `#d6e4ff` | `#eef2ff` |
  | SUMMER | `#b8789a` → `#efb6a6` | `#fff3f7` | `#fff6e2` |

- **Light:** `lampGlow()` (48 × 32, three elliptical bands at 24%, 15%, 8%) on the ground under each
  lamp head, and `bulbGlow()` (7 × 7, two bands at 30%, 12%) on each string-light bulb. Colour: warm
  `#ffc96a` mixed 30% with the theme's lamp shade. Drawn after the floor and before props, people,
  tags, badges and the activity wall.
- Not built from the proposal: window light and a time-of-day tint (D34: a fixed mood per theme).

## Motion

Gentle and optional. Typing, waving, the activity wall's blinking LIVE dot and pulsing lights, the
string lights' twinkle, the sky's twinkle and the bulb glows' flicker all stop when Reduce Motion is
on (`calm` in the world; `prefers-reduced-motion` blocks in `styles.css`).

- Sky twinkle: one of four frames, stepping once a second on the existing idle tick; frame 0 (still)
  under `calm`. No extra frames are drawn for it.
- Bulb glows: each bulb's halo drops out for one half-second in five (staggered per bulb, under
  2 changes a second); always on under `calm`.
- Top bar keyboard badges fade in under a navigation pill on hover and focus (0.12 s); no transition
  under `prefers-reduced-motion`.
- Dialogs and toasts rise 8 px and fade in over `--dur` (0.16 s, `--ease-soft`); the scrim fades in
  over the same time. Under `prefers-reduced-motion` none of them animate (`src/styles/dreamy.css`).
- The campus's P6 additions (garland stars, lawn sparkles, the medallion's glow) are still images;
  nothing new moves.

## Dialogs and panels (P5, as built)

Built in D35 (`6e94000`); `src/styles/dreamy.css`, `src/ui/Dialog.tsx`, `src/ui/EmptyState.tsx`,
`src/ui/pixelArt.ts`.

- **One anchoring (D34 decision 9):** every dialog is centred horizontally and sits a little above
  the middle of the space under the top bar: `top: calc(50% + 20px)`, `translate(-50%, -54%)`; wide
  dialogs and the Screens view are centred exactly (`-50%, -50%`); the Screens view is
  `min(1180px, 100% − 28px)` wide and `100% − 84px` tall.
- **Scrim:** `<Scrim>` behind every dialog, `--scrim` (ink at 15%), `z-index` 7, `pointer-events:
  none`: the world and the HUD behind it still take clicks; the Needs you panel stays above it.
- **Paper stays opaque.** One radius (`--r-lg`) and one ink outline on every dialog. The head is
  washed from `--head-wash` at the top to `--paper`.
- **Ornament:** a 9 × 9 art-px pixel ornament shown at 22 px (`image-rendering: pixelated`) in each
  dialog head, just left of the close button, decorative (`alt=""`): a heart in PINK VENOM and EUPHORIA,
  a moon in MIDNIGHT, a star in DREAM and Summer. Drawn by `ornament()` in `src/campus/art.ts` and
  cached per theme as a data URL.
- **HUD glass:** `--glass-sheen` over the flat glass on the bar, pills, panels, toasts and hint.
- **Agency Book:** earned Firsts are stickers: `--card`, `--r-lg`, a ring and the press shadow, the
  star mark at 19 px in `--accent`, outlined in `--accent-strong` and tilted −8°. Open tour cells are
  dotted outlines (`--btn-line`, 1.5 px).
- **Empty, loading and error states:** `<EmptyState kind tone>`: a 68 × 52 px pixel vignette from
  `emptyArt()` (inbox, team, screens, book) over one short line in `--ink-2`, centred; `t-glass` on
  the HUD panels, `t-error` in `--needs-ink` with `role="alert"`. Used in the Agency Book (no Firsts),
  an agent's dialog (nothing to report), the Team panel and the Screens view.

## Accessibility baseline

Keyboard for everything (see `EXISTING-FUNCTIONALITY.md` §7); visible focus; Escape closes; status
never by colour alone; WCAG AA contrast as the target. After P1, every audited pair passes in all
five themes (script re-run 2026-12-15); open items are listed under "Visual acceptance review".

## Open design work (proposals, not decisions)

- A contrast audit of every theme's text and status colours. Done 2026-12-15 (audit below); the
  failures were fixed by P1.
- Spacing and radius scales written down as tokens. Done in P4 (above).
- "Celestial" details and soft gradients for the dreamy direction, balanced against crisp pixel art.
  Built in P3, P5 and P6; the tweaks still open are in "Visual acceptance review (P4–P6)".

## Audit (2026-12-15)

By Agent 01, at the start of Phase 2 (D33). **These are the findings before P1–P3**, kept as the
"before" record; the values in the tables are the old ones. What was built is in the sections above
and in "Visual acceptance review (P1–P3)" below.

### How it was checked

- **Contrast:** computed with the WCAG 2.x relative-luminance formula from the token values in
  `src/themes/themes.css` and the `:root` block of `src/styles.css`, for all five themes (script:
  `contrast.py` in the session scratchpad). Glass is translucent and blurred, so it was composited
  two ways: over the theme's `--void` (the usual case, such as the top bar) and over a light pastel
  floor `#f4f0f8` (the worst case, such as the Needs you panel over a building). Blur is ignored.
  Targets: 4.5:1 for body text, 3:1 for large text (≥ 18.7 px bold or 24 px), UI components and
  focus indicators (WCAG 1.4.3, 1.4.11). Nearly all interface text is 11–13.5 px, so the 4.5:1
  target applies.
- **Tokens:** counted every distinct value in `src/styles.css` (3,733 lines, comments stripped).
- **Interface:** screenshots of the browser preview (`npm run dev`, 1512×900, device scale 1) of
  every theme at the fit zoom, at close zoom in DREAM and EUPHORIA, and the Team panel, Agency Book,
  Characters, Settings, Screens, agent dialog and chief-of-staff dialog in DREAM, plus Settings in
  MIDNIGHT and the agent dialog in Summer. Paths are under "Screenshots" below. Not captured: a toast
  (the preview raises none at load), the hire, add-room and quit dialogs, the terminal panel, and
  Reduce Motion on.

### Contrast: theme tokens

Ratios to 2 decimals; **bold** marks a failure.

| Pair (target) | PINK VENOM | DREAM | EUPHORIA | MIDNIGHT | SUMMER |
| --- | --- | --- | --- | --- | --- |
| `--ink` on `--paper` (4.5) | 17.06 | 11.49 | 11.04 | 16.16 | 10.71 |
| `--ink-2` on `--paper` (4.5) | 7.49 | 5.97 | 5.66 | 7.84 | 5.31 |
| `--ink-2` on `--paper-2` (4.5) | 6.80 | 5.39 | 5.14 | 7.06 | 4.92 |
| `--ink-3` on `--paper` (4.5) | **3.51** | **3.08** | **2.96** | **3.56** | **2.89** |
| `--ink-3` on `--paper-2` (4.5) | **3.19** | **2.78** | **2.69** | **3.21** | **2.68** |
| `--accent-ink` on `--accent`, primary button (4.5) | **3.29** | **3.80** | **2.82** | **4.08** | **3.91** |
| `--accent-ink` on `--accent-hi`, its hover (4.5) | **2.76** | **3.02** | **2.36** | **3.21** | **3.20** |
| `--accent` as a selected outline on `--paper` (3) | 3.19 | 3.72 | **2.73** | 3.82 | 3.76 |
| `--focus` ring on `--paper` (3) | **2.09** | **1.72** | **1.83** | **1.65** | **2.11** |
| `--focus` ring on glass (3) | 8.74 | 5.44 | 4.49 | 10.85 | 3.02 |
| needs-you text `--red` on `--paper` (4.5) | 4.76 | 4.80 | 4.75 | 4.58 | 4.71 |
| done text `--green` on `--paper` (4.5) | 5.53 | 5.57 | 5.52 | 5.32 | 5.47 |
| working text (theme `--blue`) on `--paper` (4.5) | **3.98** | 4.51 | **3.43** | **3.82** | **3.76** |
| `--on-glass` on glass over void (4.5) | 17.00 | 8.66 | 7.66 | 17.34 | 5.97 |
| `--on-glass` on glass over a light floor (4.5) | 11.85 | 5.48 | 4.90 | 12.20 | **3.96** |
| `--on-glass-2` on glass over void (4.5) | 6.99 | **4.46** | **4.10** | 7.04 | **3.39** |
| `--on-glass-2` on glass over a light floor (4.5) | 5.62 | **3.19** | **2.94** | 5.72 | **2.52** |
| `--accent` text on glass: Team building headings (4.5) | 5.72 | **2.52** | **3.01** | 4.70 | **1.69** |
| needs-you dot `#f07b6b` on glass (3) | 6.94 | 3.53 | 3.13 | 7.08 | **2.44** |
| working dot `#6fb5e0` on glass (3) | 8.38 | 4.27 | 3.78 | 8.55 | **2.94** |
| done dot `#7cc596` on glass (3) | 9.21 | 4.69 | 4.15 | 9.39 | 3.23 |
| usage amber `#e5b567` on glass (3) | 9.97 | 5.08 | 4.49 | 10.17 | 3.50 |
| error text `#ffb4a8` on glass (4.5) | 11.05 | 5.63 | 4.98 | 11.27 | **3.88** |
| ghost-button outline `--edge` on `--paper` (3)* | **1.34** | **1.33** | **1.34** | **1.34** | **1.32** |

\* Ghost buttons are also identified by their label and a 2 px under-shadow, so this is advisory
rather than a strict 1.4.11 failure; it is why they read as faint, flat "corporate" buttons.

Fixed pairs (the same in every theme): white on the needs-you tag `#bf3a2c` 5.44 (pass); white on a
name tag `rgba(28,26,36,.72)` over lawn 8.54 (pass); needs-you text `#c4463a` on the Raggy briefing
card's fill `#fce6e2` **4.10 (fail)**; done text `#2f7350` on `#e6f3ea` 4.98 (pass).

**Summary.** Primary text, secondary text (`--ink-2`) and the needs-you and done colours pass
everywhere. Failing in **every** theme: the quietest text (`--ink-3`, used 31 times: timestamps,
hints, "Earned 12 Dec", card captions), white on the accent button, and the focus ring on paper (so
keyboard focus is hard to see in every dialog). Summer's glass is the weakest surface: even its
status dots fall under 3:1. DREAM, EUPHORIA and Summer use `--accent` for text on glass, where it
can't be read. "Working" text isn't blue in four themes, and fails contrast in four.

### Tokens: what `styles.css` actually uses

| Kind | Distinct values | Uses | Most common | Notes |
| --- | --- | --- | --- | --- |
| Spacing (padding, margin, gap) | 26 | 409 | 8, 10, 6, 12, 4, 7, 14 px | Odd steps (3, 5, 7, 9, 11, 13, 19 px) sit beside a usable 4 / 8 / 12 / 16 base |
| Border radius | 14 | 98 | 7, 8, 10, 12 px | 3, 4, 5, 6, 7, 8, 9, 10, 12, 14 px, 1.5 px, 99 and 999 px |
| Font size | 14 | 131 | 12, 12.5, 13, 11.5, 13.5 px | Five sizes within 2 px of each other; no display size above 19 px |
| Font weight | 10 (+ inherit) | 81 | 650, 600, 680, 620, 700 | 450, 500, 540, 550, 560, 600, 620, 650, 680, 700 |
| Box shadow | 30 | 60 | `0 2px 0 var(--edge)` family | 40 of 60 use theme variables |
| Motion duration | 10 | 25 | 0.08 s, 0.12 s, 0.14 s, 0.16 s | Plus 0.8 s, 1.2 s and 1.6 s for spinners and pulses |
| Easing | 4 | 11 | ease-out, `cubic-bezier(.2,.8,.3,1)` | |
| Keyframes | 4 | | `rise`, `screen-busy`, `pulse`, `spin` | 6 `prefers-reduced-motion` blocks |
| `backdrop-filter` | 3 rules, all `blur(10px)` | | | |

**Hard-coded colours that bypass the theme:** 80 distinct literals, 140 uses outside `:root`
(against 293 `var(--…)` uses). The ones that matter:

| Where | Literal | Effect |
| --- | --- | --- |
| Ghost buttons, close button, tiles (`.btn.ghost`, `.close`, `.tile`) | `#fff` (19 uses) | Pure white cards on tinted paper in every theme: the flat "SaaS" look |
| Needs-you cards, stop and danger buttons, the ask form (`.ri.t-red`, `.ask-form`, `.btn.stop`, `.btn.ghost.danger`) | `#fce6e2`, `#eeb2a8`, `#fbe9e5` | A fixed coral that clashes with DREAM lavender and MIDNIGHT navy |
| Selected answer (`.ask-opt.on`) | `#fff6e4` | Cream in every theme |
| Portrait backgrounds (`.portrait.t-*`) | `#e9e1d2`, `#f3d3cc`, `#d3e8d9`, `#d2e4f0` | Beige or status tints, not themed |
| HUD status dots, usage meter (`.dot.*`, `.meter i`) | `#6fb5e0`, `#7cc596`, `#f07b6b`, `#e5b567`, `#7cb9e0` | Not tokens; blue and green differ from the world's |
| Error text on glass (`.toast.failed`, `.error-chip`, `.usage-error`) | `#ffb4a8` | Fails on Summer glass |
| Link kinds in briefs (`.kind.k-*`), `.skill-note` | `#2b5b8f`, `#5a4590`, `#4450b8`, `#3d55a8` … | Fixed blues and purples |
| Glass fills (`.chip`, `.room-dept`, `kbd`) | `rgba(255,255,255,.04–.7)`, 12 variants | Fine on dark glass; flat grey on DREAM, EUPHORIA and Summer glass |
| Pixel art (`src/campus/art.ts`) | `#7cb9e0`, `#f07b6b`, `#8fd6a0`, `#e5b567` | **Status colours used as decoration** (vending-machine cans, macarons, screen bars), so red, blue and green in the world don't only mean status |

### Interface

| Area | What reads as dreamy | What reads as corporate, inconsistent or cluttered |
| --- | --- | --- |
| Top bar | Glass tinted per theme | At 1512 px wide (a 14-inch MacBook's default) the chips wrap onto two lines ("3 / working", "4 need / you", "1 to sign / in", the usage text), so the bar looks broken. Eleven items of roughly equal weight, mostly grey pills with keyboard badges: a toolbar, not a world. The counts ("4 need you") are the quietest text in the bar (`--on-glass-2`), though they're the most important thing on it. The wordmark is plain 13 px text. |
| Needs you panel | Portraits, short lines | Covers the right of the campus at the fit zoom (The Styling Room's name and rooms are hidden under it in every theme). Its heading is quiet grey. Fine as a list, but undecorated. |
| Team panel | Grouped by building | A dense tree: building headings in accent on glass (unreadable in DREAM, EUPHORIA and Summer) and small tool rows. It covers the left third of the campus. |
| Dialogs (agent, Raggy, Settings, Agency Book, Characters, Screens) | Pixel portraits in the heads; soft 2 px under-shadows on cards | White cards, grey hairlines, 19 px title: the look of a productivity app. Two anchorings: Characters, agent and Screens hang from the top, while Settings, Agency Book and Raggy sit at the bottom with the campus above them; there's no scrim either way, so the HUD and the world compete with the dialog. The theme only shows in the accent and the selected outline; MIDNIGHT's dialogs look the same as DREAM's. In Screens, DREAM's "Working" label is lavender, not blue (`p2/dream-screens.png`). The Raggy briefing uses fixed coral and peach cards in every theme. |
| Agency Book | Stars on earned Firsts | It's a list of bordered cards; nothing about it feels like a keepsake book. The tour grid's unplayed cells are blank grey bars. |
| Characters | Big crisp sprites on soft tiles | Busy: 11 person chips, 7 staff chips, then a grid of 33. Fine for its job; the tiles are plain white. |
| Hint and hand-off | | The walking hint sits over the campus's top edge at the fit zoom; "Hand off a task" and the zoom stack are separate floating pills with different shapes. |
| Campus at fit zoom | Pastel floors, checkerboards, flowers, string lights, the star medallion | A flat single-colour void round the map (a third of the window); no sky, no light, nothing celestial. Interiors read clearly. Building and room signs are all the same accent pill, so building names and room names have the same weight. |

**Status reads first?** Mostly yes in the world: red name tags and the `?`/`!`/`✓` badges are
the strongest marks on the map. In the HUD, no: the counts are the quietest text in the top bar.
In dialogs, "Needs you, 4m ago" is red text only (it passes 4.5:1).

### Campus: cheap dreamy wins and known art gaps

- **No sky.** `world.ts` fills the window with `scene().void` every frame; a per-theme sky
  (gradient plus a fixed field of pixel stars) can be pre-rendered once, like the floor already is
  (`this.floor`), at no per-frame cost.
- **No light.** The only lighting is the CSS vignette on `.office::after`. Lamp posts and string
  lights are drawn but give no glow.
- **Motion budget already exists.** The world redraws at 4 fps when quiet and 12 fps when someone is
  animated (`tick`, `world.ts` l. 981), and the string lights already twinkle on that tick and stop
  under `calm`. Slow twinkles can ride that tick without adding frames.
- **Art gaps:** (1) the short end walls of buildings reuse the long-wall facade and read as flat
  strips (no facade variant); (2) corridor room names are floating accent pills, the same as building
  names, not plates on the wall; (3) corridors are a flecked runner on a light strip and don't read as
  a hallway (no skirting, doors or wall details).
- **Status colours in decoration** (above) weaken "red means needs you" on the map.

## Visual acceptance review (P1–P3)

By Agent 01, 2026-12-15, of commit `3e5da8a` against the proposals below and the creative direction.

**How it was checked.** Screenshots from the browser preview at 1512 × 900 (device scale 1): the
developer's set (top bar at 1280, 1512 and 1728 px in all five themes; fit and close zoom in all
five; MIDNIGHT under Reduce Motion; Settings in EUPHORIA; DREAM before), plus my own: DREAM with the
HUD hidden (to see the whole sky and the moon), filled buttons and a selected answer in PINK VENOM
and EUPHORIA, and enlarged crops of lamp glows (four themes, close zoom), the terrace string lights
(DREAM, MIDNIGHT, fit) and the map's edge in EUPHORIA and Summer. Contrast: the session's
`contrast.py` re-run on `src/styles.css` and `src/themes/themes.css` (159 of 159 pass), plus hand
calculations for the pairs it doesn't cover. Not checked: keyboard focus rings (headless Chrome
doesn't match `:focus-visible` on scripted focus, so I read the CSS instead), motion itself (stills
only; I read the code for the twinkle and flicker rates), Retina scale, frame time.

**The contrast script's row changes are legitimate.** Each changed row now measures the token the
code actually uses: `--accent-strong` for `.btn.primary` and the selected outlines (decision 2a);
`--needs-ink`, `--working-ink`, `--done-ink` for status text (decision 3); the status tokens for the
dots; `--error-on-glass`; `--accent-on-glass`, which the Team building heads now use
(`themes.css`); and `--btn-line`, which `.btn.ghost` now uses as its border. The added rows
(`--paper-2`, glass over a light floor) are stricter than before. Two gaps, though: retiring the old
"working text (`--blue`)" row also stopped measuring `--blue`, which is still link text and still
fails (below); and status dots are measured only on glass over the void, not over a light floor.

| Workstream | Verdict |
| --- | --- |
| P1 Readable everywhere | **Accept with tweaks** |
| P2 Calmer top bar | **Accept** (two small follow-ups) |
| P3 Sky and soft light | **Accept with tweaks** |

**P1.** Status reads first and is one set everywhere: blue "working" dots and text in all five
themes; quiet text, ghost buttons and selected outlines now visibly hold their own. DREAM, MIDNIGHT
and Summer keep their identity in the deeper buttons. Tweaks:

1. **EUPHORIA's filled buttons read chocolate brown, not rose gold.** `--accent-strong` `#965645` →
   `#a35a5c` (white 5.03:1; 4.43:1 as an outline on `--paper-2`, above 3:1) and `--accent-strong-hi`
   `#844b3c` → `#8f4e50` (6.22:1).
2. **PINK VENOM (optional):** `#cc0062` is a deep raspberry; for a little more neon, `--accent-strong`
   → `#d6006a` (5.16:1) and `--accent-strong-hi` → `#c00060` (6.16:1).
3. **Link text fails in four themes.** `--blue` is still the colour of `.md a`, `.links-box .label`
   and `.log .l-routed .what:hover .res`: 3.98 (PINK VENOM), 3.43 (EUPHORIA), 3.82 (MIDNIGHT), 3.76
   (Summer) on `--paper`. Add `--link: var(--accent-strong-hi)` to `:root` and use it in those three
   rules (5.4–6.2:1 on `--paper-2` in every theme, with tweak 1); keep links underlined. Add the
   rows "link on paper" and "link on paper-2" to the script.
4. **Advisory:** the needs-you dot on glass over a light floor (the top bar at close zoom) is 2.83:1
   in DREAM and 2.96:1 in EUPHORIA. The chip's text and red tint carry the meaning, so it isn't a
   failure. If wanted: DREAM `--glass` alpha `.86` → `.90` and EUPHORIA `.88` → `.90` (3.17 and
   3.12:1). Add the "dots on glass over a light floor" rows to the script either way.

**P2.** One line at 1280, 1512 and 1728 px in every theme; "4 need you" is the first and strongest
thing in the bar; navigation is quiet; the wide wordmark with its pixel star gives the bar a name
rather than a label; the bar is calm, with the slack in the middle. Follow-ups, not blockers:

1. The hint and the hand-off and zoom pills were not touched (proposal: the hint off the campus, the
   two pills one shape). At close zoom the hint covers room signs (Summer's "web-app"). Fold into
   P4/P5.
2. Optional: "1 to sign in" uses the needs-you red dot but sits in the right-hand group; moving it
   straight after "3 working" would keep every red mark together.

**P3.** The sky is the dreamy gain it was meant to be: DREAM's lavender-to-blush is exactly the
direction; MIDNIGHT's field reads as night; PINK VENOM's pink stars on lacquer are on brand;
EUPHORIA's paler sky still lets the campus stand out, because the green lawn frame differs in hue.
Status still leads (stars are 1 px, glows sit under tags and badges). Tweaks:

1. **The moon is never seen.** It's placed at `w − 24`, `y ≤ 16` art px, which is always under the
   40 px top bar (and the Needs you panel). Place it in screen terms: centre at 22% of the window's
   width and 54 CSS px from the top (`round(54 × dpr / s)` art px), passed from `world.ts` into
   `skyArt` and included in the cache key. That sits below the bar, clear of the centred hint and the
   right-hand panel, and above the map at the fit zoom in all five themes.
2. **Summer's horizon melts into the house.** `skyHi` `#efb6a6` against the wall cap `#e7a9c4` is
   1.10:1 in luminance, so the house's bottom edge dissolves. `skyHi` → `#d4928f` (1.31:1 against the
   wall cap, 1.55:1 against the base; still a coral sunset).
3. **Lamp glows are too faint on light floors and grey on MIDNIGHT's navy** (warm mixed 30% with a
   blue lamp shade gives beige, which reads as fog). In `art.ts`: mix `0.3` → `0.12` in `lampLight`;
   `lampGlow` bands `[0.24, 0.15, 0.08]` → `[0.30, 0.18, 0.09]`; `bulbGlow` `[0.3, 0.12]` →
   `[0.42, 0.16]`. Bulb halos are invisible at the fit zoom on the maple deck; that's acceptable.
4. **Optional:** PINK VENOM's field is as dense as MIDNIGHT's (both hit the 0.6 density cap), though
   MIDNIGHT is meant to be the densest. A per-theme star density (PINK VENOM about 0.6× of the cap)
   would keep PINK VENOM sleek.

## Visual acceptance review (P4–P6)

By Agent 01, 2026-12-15, of commits `7113ae3`..`6e94000` against the proposals below, the spec
(`docs/specs/phase2-batch2.md`) and the creative direction.

**How it was checked.** Screenshots from the browser preview at 1380 × 880 (device scale 1). The
developers': P4 before and after (top bar at 1280 and 1380, Settings, the Agency Book; DREAM and
MIDNIGHT); P5 (Settings, the Agency Book, Screens, Team, Characters, staff, hand-off and the empty
Screens and Team states in DREAM and MIDNIGHT; the Agency Book in all five themes; MIDNIGHT's book
under Reduce Motion; the campus at fit and close in all five); P6 (the new art on sheets per theme,
end walls, the Sound Lab hall, the lobby, the terrace, fit and close per campus theme). Mine:
PINK VENOM and EUPHORIA at fit again, with an enlarged crop of PINK VENOM's studio row. Read in code:
`src/styles/base.css`, `dreamy.css`, `themes.css`, the plate drawing in `world.ts`, `moonBench`,
`corridorTile` and the red lights in `src/campus/art.ts`, the plate colours in `palettes.ts`.
Contrast and tests: the developers' reports (189/189, plus 54 and 96 extra rows, all pass; vitest
2902 passed; build passes). I did not re-run them. Not checked: focus rings live, motion itself
(stills only), Retina scale, frame time.

| Workstream | Verdict |
| --- | --- |
| P4 Design tokens | **Accept** |
| P5 Dreamy dialogs | **Accept with two small tweaks** |
| P6 Campus art | **Accept with tweaks** (one is a fit-zoom collision, so do it before release) |

**P4.** Invisible as intended: the before/after pairs differ only by snapped spacing (Settings'
sections a few px airier) and the pearl `--card` in place of white, which suits every theme. No
theme lost identity; the top bar is unchanged at 1280 px. No tweaks.

**P5.** Dialogs now belong to their theme and stay calm: opaque paper, one radius and outline, a
faint wash, a small ornament, wide titles. Readable in DREAM and MIDNIGHT; Reduce Motion is still.
The scrim (ink at 15%) is barely visible on DREAM's lavender and on the dark skies; that is what D34
asked for ("light"), and the `--pop` shadow separates the dialog, so keep it. The empty states are
gentle and on-theme (MIDNIGHT's moon monitor). Tweaks:

1. **Stickers read as "selected".** The earned Firsts' ring is `--accent-strong`, the same 1.5 px
   ring as a selected theme in Settings, so half the book looks selected. In `dreamy.css`,
   `.book-item.earned` ring → `inset 0 0 0 1.5px color-mix(in srgb, var(--accent) 55%, var(--card))`
   (decoration; "Earned …" and the star carry the meaning). The star's −8° tilt is right: keep it.
2. **The ornament crowds the close button** and reads as a second button. Delete the rule
   `.dialog-ornament + .close { margin-left: calc(var(--s-3) * -1); }` so a full gap separates them.

**P6.** The campus gains a lot without noise: end walls now read as buildings, hallways read as
halls, MIDNIGHT's brass plates and lamp moons are lovely, DREAM's pale-pink runner is exactly the
direction, Summer is untouched. Plate colours are right per theme (pearl on PINK VENOM and DREAM,
rose-gold brass on EUPHORIA, brass on MIDNIGHT); none is near a status colour. Wall-detail density
(a poster, sconce, gold record or mirror every few tiles, on wall tiles only) is fine at both
zooms. The status colours are gone from decoration. Tweaks:

1. **Plates collide with name tags at the fit zoom** (all four campus themes): "web-app" sits on
   Hugo's and Iris's tags, "data-tools" on Mabel's. Before P6 the studio pill sat lower, in the door
   row, and cleared them. In `world.ts` `plate()`, when compact: put the plate's top at `y` (where
   the pill's top was) instead of `y − 0.35 h`, and size 8.5 → 9 px to match compact name tags. If
   a plate would still touch a name tag, draw the tag over it (tags are drawn last). Acceptance: no
   overlap at fit in four campus themes.
2. **Truncated room plates at fit** ("REHEARS…", "VOCAL BO…", "COSTUME…", "KARAOKE…") read as
   broken. When compact, hide the amenity plates (the building pill names the building; the room is
   named at close zoom); studio plates keep shortening as now.
3. **PINK VENOM's black hallway runner** reads as a hole through each building at fit. Keep the
   lacquer but warm it: `hallRug` `#25202a` → `#3f2b3a` (`palettes.ts`); the pink border still
   stands out (about 4:1).
4. **The legless moon bench** reads as a bowl lying on the deck. Give it two feet: in `moonBench`,
   `rect(g, 9, 16, 2, 2, P.outline)` and `rect(g, 21, 16, 2, 2, P.outline)` (the sprite is already
   18 rows; `up: 2` stays).
5. **Red lights near status red** (C7 follow-up): the vocal booth's recording light and the Sound
   Lab's on-air light are `#ff5a6e` (`art.ts`, `vocalBooth` and the facade), a few degrees from
   needs-you red, and at fit they read as status dots. Both → the warm lamp light `#ffc96a`. They
   predate P6, so this is a small extension of C7.

## Phase 2 proposal

**P1–P3 are built** (D34, commit `3e5da8a`; review above). **P4–P6 are built** (D35, commits
`7113ae3`..`6e94000`; review above). The texts below are the original proposals. Scope is refinement (D24, D33): the same campus, the same five themes,
the same layout, interactions and status meanings. Ordered smallest valuable first; each can be
approved and shipped alone, except that P5 builds on P1 and P4.

Common to every workstream: every theme, Summer included; status (needs you, working, done) stays
the strongest colour on screen and keeps its marks; pixel art stays crisp (whole-pixel scale,
`imageSmoothingEnabled = false`, one-pixel outlines, no smooth gradients inside sprites); anything
that moves stops under Reduce Motion (`calm`, `prefers-reduced-motion`); no new dependencies; the
contrast script is re-run on every theme, and every theme is screenshotted at the fit zoom and close
up before and after.

### P1. Readable everywhere: contrast and status tokens (S) — BUILT

**Built** (D34, `3e5da8a`), as specified; reviewed: accept with tweaks (see "Visual acceptance
review"). The text below is the original proposal.

- **What and why.** Make every failing pair in the audit pass, and give status one set of colours.
  Per theme: darken `--ink-3` until it reaches 4.5:1 on `--paper-2`; add `--accent-strong` (a deeper
  shade of the accent) for filled buttons and selected states, keeping `--accent` for decoration, so
  white labels pass 4.5:1; a focus ring that passes 3:1 on paper and glass (a 2 px `--focus-ring` in
  a deeper tone, with a 1 px paper gap); `--on-glass-2` raised from 62% to about 78% opacity; a
  readable `--accent-on-glass` for the Team building headings; Summer's glass deepened a little.
  Global: status tokens `--needs`, `--working`, `--done` (dots, meters, the world) and `--needs-ink`,
  `--working-ink`, `--done-ink` (text on paper), used by the HUD dots, dialog states and the world, so
  "working" is blue in every theme. The world's values stay as they are; the HUD's blue and green
  move to match them.
- **Before / after.** Before: grey timestamps and captions at under 3:1, washed-out primary buttons,
  a focus ring you can barely see on dialogs, pink or brown "working" text (screenshots:
  `p2/dream-book.png`, `p2/dream-agent.png`, `p2/summer-agent.png`). After: the same layout and
  colours, a shade deeper where it fails; focus clearly visible; status colours identical everywhere.
- **Files and owner.** Agent 03: `src/themes/themes.css`, `src/styles.css` (`:root`, `.dot`, `.meter`,
  `.state`, `.btn.primary`, `:focus-visible`), `src/office/world.ts` (read the status colours from
  one shared constant instead of literals).
- **Risks.** Theme identity: PINK VENOM's and EUPHORIA's button colours get noticeably deeper (the
  decision is below). Per-frame cost: none. Reduce Motion: none.
- **Acceptance.** The contrast script passes every row in all five themes (4.5:1 text, 3:1 UI and
  focus); the same three status hex values in the HUD, dialogs and world; screenshots of all five
  themes reviewed by Agent 01.

### P2. A calmer top bar and HUD (S) — BUILT

**Built** (D34, `3e5da8a`), except the hint move and the shared hand-off/zoom pill shape; reviewed:
accept. The text below is the original proposal.

- **What and why.** Fix the wrapping and give the bar a hierarchy: status first, then usage, then
  navigation. Chips never wrap (`white-space: nowrap`, shorter labels: "3 working", "4 need you" in
  `--on-glass` at 650 weight, the needs-you chip with the red dot first); the usage text shortens below
  1600 px ("47% · 37m"; full wording in its tooltip and panel); navigation buttons drop to quieter
  pills, keyboard badges shown on hover and focus only; the wordmark becomes a small pixel-star mark plus
  "IDOLVERSE" in Archivo's wide width (already bundled: `@fontsource-variable/archivo/wdth.css`). The
  hint moves below the bar's centre so it doesn't sit on the campus; the hand-off and zoom pills share
  one shape and radius.
- **Before / after.** Before: `p2/dream-fit.png` (chips on two lines, eleven near-equal grey pills). After:
  one line at 1512 px; the eye lands on "4 need you" first.
- **Files and owner.** Agent 03: `src/ui/Hud.tsx`, `src/ui/Usage.tsx`, `src/styles.css` (HUD section).
- **Risks.** The usage wording is D18 ("Session N% · resets <time> (in <countdown>)"): shortening it
  at narrow widths needs the Product Owner's OK (it stays complete in the tooltip and panel). Keyboard
  badges hidden until hover: shortcuts stay listed in each button's title. No per-frame cost.
- **Acceptance.** No wrapping in the top bar at 1280, 1512 and 1728 px in every theme; status counts
  are the highest-contrast text in the bar; every button keeps its label or `aria-label` and a 24 px
  target.

### P3. Sky and soft light on the campus (S–M) — BUILT

**Built** (D34, `3e5da8a`): sky, stars, moon, lamp and bulb glows, with a fixed mood per theme and no
time-of-day tint; reviewed: accept with tweaks. The text below is the original proposal.

- **What and why.** The biggest dreamy gain for the least art: replace the flat void with a per-theme
  sky, and add soft light. Details in `CAMPUS-ENVIRONMENT.md`, "Phase 2 proposals". In short: a
  vertical gradient sky with a fixed field of 1–2 px pixel stars and a crescent moon, pre-rendered
  once per theme and window size; stepped (banded, not smooth) pixel glows under lamp posts and
  string lights; an optional time-of-day tint.
- **Before / after.** Before: `p2/dream-fit.png`, `p2/midnight-fit.png` (a flat colour around the
  map). After: the campus floats in a soft sky, lavender to blush in DREAM, navy with brighter stars in
  MIDNIGHT, black lacquer with pink stars in PINK VENOM, cream to powder blue in EUPHORIA, warm
  sunset pink in Summer.
- **Files and owner.** Agent 02: sky and glow art (new functions in `src/campus/art.ts`, colours from
  `src/themes/palettes.ts`, new palette fields `sky`, `skyHi`, `star`). Agent 03: drawing order and
  caching in `src/office/world.ts`.
- **Risks.** Per frame: the sky must be a cached canvas drawn with one `drawImage`, glows pre-rendered
  sprites; no gradients built per frame. Status: tint and glows are drawn **under** name tags, badges
  and the activity wall, never over them. Reduce Motion: stars are still when `calm`. Summer: the sky
  applies; lamp glows only where Summer has lamps.
- **Acceptance.** Frame time when quiet unchanged within measurement noise (compare a 10 s trace
  before and after); no sub-pixel blur at any zoom; the status contrast in the world unchanged (tags
  and badges drawn last); still under Reduce Motion; all five themes screenshotted at fit and close.

### P4. Design tokens: one scale for space, shape, type and motion (M) — BUILT

**Built** (D35, `7113ae3` split, proven byte-identical; `b674721` tokens); reviewed: accept. As
built: "Scales and shared tokens (P4, as built)" above.

- **What and why.** Write the scales down and use them, so new work stays consistent and themes can
  restyle components in one place. Spacing `--s-1…--s-6` = 2, 4, 8, 12, 16, 24 px (6 and 10 kept
  as half steps); radius `--r-sm` 4, `--r-md` 8, `--r-lg` 12, `--r-pill` 999 px; type `--t-xs` 11,
  `--t-sm` 12, `--t-md` 13.5, `--t-lg` 15, `--t-xl` 19, `--t-display` 24 px; weights 500, 650, 750;
  shadows `--shadow-press` (the 2 px under-edge), `--shadow-float` (HUD), `--shadow-pop` (dialogs);
  motion `--dur-fast` 0.08 s, `--dur` 0.16 s, `--dur-slow` 0.3 s, `--ease-soft`
  `cubic-bezier(.2,.8,.3,1)`. Replace the 80 colour literals with tokens: status tints
  (`--needs-fill`, `--needs-edge`, …) and card white (`--card`, per theme: pearl, not `#fff`).
- **Before / after.** Mostly invisible: values snap to the nearest step (at most 1 px). The one visible
  change: cards and ghost buttons become the theme's pearl `--card` instead of pure white, and the
  needs-you cards take a themed tint.
- **Files and owner.** Agent 03: `src/styles.css`, `src/themes/themes.css`. Agent 01 reviews.
  `styles.css` is large (roadmap gap 9); this is a good moment to split it by area, which the Lead
  Developer decides.
- **Risks.** Regressions across 3,700 lines: needs before/after screenshots of every dialog in every
  theme. No per-frame cost, no motion change.
- **Acceptance.** No more than 6 spacing, 4 radius, 6 font-size and 3 weight values outside `:root` and the
  theme blocks (exceptions listed); no hex or `rgba` literal outside them except in pixel-art
  `<canvas>` code; the contrast script still passes.

### P5. Dreamy dialogs and panels (M; after P1 and P4) — BUILT

**Built** (D35, `831b897` art, `6e94000` dialogs); reviewed: accept with two tweaks. As built:
"Dialogs and panels (P5, as built)" above. The optional "1 to sign in" move was not made.

- **What and why.** Bring the interface into the world's look without losing legibility. Paper stays
  opaque (text never sits on glass blur), but: a soft header wash in each dialog (the theme's paper
  into a faint accent tint, top to bottom); one radius (`--r-lg`) and one ink outline on all dialogs,
  matching the pixel art's outlines; a small pixel-art ornament (a 2× star or moon, drawn in code as
  an inline image, `image-rendering: pixelated`) in each dialog head; titles in Archivo wide at 750;
  a soft tinted scrim (about 15%) behind dialogs so the HUD steps back; all dialogs anchored the same
  way; HUD glass with a faint top-to-bottom gradient (the theme's `--glass-hi`) instead of a flat
  fill; the Agency Book's earned Firsts as "stickers" (accent star, pearl card) and the tour grid's
  empty cells as dotted outlines; empty, loading and error states for each panel (a short line and a
  small pixel figure, never a blank box); a 0.16 s rise-and-fade for dialogs and toasts.
- **Before / after.** Before: `p2/dream-settings.png`, `p2/midnight-settings.png`,
  `p2/dream-cos.png`, `p2/dream-book.png` (white cards, two anchorings, no theme beyond the accent).
  After: the same content and controls, but each dialog visibly belongs to its theme; MIDNIGHT's
  dialogs get a cool silver-violet wash, EUPHORIA's a cream-rose one.
- **Files and owner.** Agent 03: `src/styles.css`, `src/themes/themes.css`, `src/ui/Dialog.tsx`
  (anchoring, scrim), `src/ui/AgencyBook.tsx`, `src/ui/Toasts.tsx`. Agent 02: the ornament and
  empty-state pixel art.
- **Risks.** Changing dialog anchoring and adding a scrim changes how dialogs feel (decision below).
  `backdrop-filter` is costly in WebKit: no new blurred layers; the scrim is a plain tint.
  Reduce Motion: the rise becomes a fade or nothing. Status: needs-you cards keep the strongest tint
  in any dialog.
- **Acceptance.** Every dialog listed in `EXISTING-FUNCTIONALITY.md` §6 screenshotted in all five
  themes; contrast passes; Escape and focus order unchanged; nothing moves under Reduce Motion.

### P6. Campus art: halls, plates, facades and celestial touches (M–L) — BUILT

**Built** (D35, `831b897` art, `6e94000` wiring); reviewed: accept with tweaks. As built:
`CAMPUS-ENVIRONMENT.md`, C3–C7.

- **What and why.** Fill the noted art gaps and add a few celestial details. Details in
  `CAMPUS-ENVIRONMENT.md`, "Phase 2 proposals". In short: a facade variant for short end walls;
  wall-mounted sign plates for corridor room names (building names keep their pill); corridors that
  read as hallways; star-topped lamp posts, a crescent-moon bench and a star garland on the terrace;
  and the status colours taken out of decoration.
- **Before / after.** Before: `p2/dream-zoom.png`, `p2/euphoria-zoom.png`. After: buildings read as
  buildings from every side, room names sit on the walls, the terrace feels like a night-sky garden.
- **Files and owner.** Agent 02: `src/campus/art.ts`, `src/themes/palettes.ts`. Agent 03:
  `src/campus/layout.ts` (plate positions), `src/office/world.ts` (plate drawing), and the tests in
  `src/office/layout.test.ts`.
- **Risks.** Labels colliding at the fit zoom; reachability invariants (new props must not block
  paths); every campus theme repaints the new art (Summer's dream house is untouched by this item).
  Per frame: new props go into the pre-rendered floor or prop sprites.
- **Acceptance.** `layout.test.ts` passes, extended for plates; no label collisions at the fit zoom
  in four campus themes; the four campus status colours appear in the world only as status marks.

## Decisions for the Product Owner (P1–P6)

Decisions 1–8 were settled by D34 for the first batch (P1–P3 approved; 2a, unified status colours,
shortened usage text, no new font, gradients in the sky only so far, slow twinkle by default, a
fixed mood per theme). D34 also chose one dialog anchoring with a light scrim for P5 (9). D35
approved P4–P6. Still open: 10.

1. **Which workstreams to approve**, and in what order (recommended: P1, P2, P3 now; P4 and P5
   next; P6 last or alongside P3).
2. **Accent buttons (P1).** White on the accent fails in every theme. Options: (a) a deeper
   `--accent-strong` for filled buttons only (recommended; the swatches stay); (b) dark ink text on the
   current accent; (c) leave as is. Either (a) or (b) changes how PINK VENOM and EUPHORIA buttons look.
3. **Status colours (P1).** Unify on the world's red `#f07b6b`, blue `#7cb9e0`, green `#8fd6a0` (for
   text, deeper inks), so "working" is blue in every theme. This changes how status is shown in the
   HUD and dialogs, so it needs your OK.
4. **Usage bar wording at narrow widths (P2).** Shorten D18's wording below 1600 px, keeping it in
   full in the tooltip and panel, or keep it as it is and let other items give way.
5. **Typography.** Recommended: no new font; use Archivo's width axis (already a dependency) for the
   wordmark and titles. A pixel or display font would be a **new dependency** and is not proposed.
6. **How far gradients and glass go (P3, P5).** Recommended: gradients in the sky, the dialog header
   wash and the HUD glass only; dialog bodies stay opaque paper; no new blur layers.
7. **Ambient motion by default (P3, P6).** Recommended: stars twinkle slowly (on the existing 4 fps
   quiet tick, no extra frames), off under Reduce Motion. Alternatively still by default, with a
   Settings switch.
8. **Time-of-day tint (P3).** (a) Follow the Mac's clock (dawn, day, dusk, night, a 10% tint at
   most); (b) a fixed time per theme (MIDNIGHT night, the others golden hour); (c) none. Recommended
   (b) to start: predictable, and no surprise darkening during work.
9. **Dialogs (P5).** One anchoring for all dialogs (recommended: centred slightly above the middle)
   and a light scrim behind them, or keep today's mix of top and bottom with no scrim.
10. **Panels over the campus (not a workstream yet).** At the fit zoom the Needs you panel hides the
    right-hand building and the Team panel the left. Should the fit zoom leave room for open panels?
    That changes D16/D32 behaviour slightly, so it's listed here rather than proposed.

### Screenshots (session scratchpad, not in the repo)

All 1512×900 from the browser preview, in
`/private/tmp/claude-501/-Users-Christine/ab1e0ec0-7001-4e5b-8ddd-b59da426ef61/scratchpad/p2/`:
`pink-venom-fit.png`, `dream-fit.png`, `euphoria-fit.png`, `midnight-fit.png`, `summer-fit.png`,
`dream-zoom.png`, `euphoria-zoom.png`, `dream-team.png`, `dream-book.png`, `dream-chars.png`,
`dream-settings.png`, `midnight-settings.png`, `dream-screens.png`, `dream-agent.png`,
`dream-cos.png`, `summer-agent.png`. The scratchpad can be cleared; re-take them with the preview if
needed.

After P1–P3 (the review above), in the same scratchpad: `p2b/` (the developer's: `bar-<theme>-<width>.png`,
`fit-<theme>.png`, `zoom-<theme>.png`, `calm-midnight.png`, `settings-euphoria.png`) and `rev/`
(mine: `nohud-dream.png`, `moonz.png`, `btnc-pink-venom.png`, `btnc-euphoria.png`,
`lamp-<theme>.png`, `ter-<theme>-z.png`, `sum-edge-z.png`, `eu-edge-z.png`).

After P4–P6, in the same scratchpad: `p4/` (`before-` and `after-<theme>-bar|dialog|book.png`),
`p5/` (`<theme>-book.png`, `<theme>-fit.png`, `<theme>-close.png`, DREAM and MIDNIGHT dialogs and
empty states, `midnight-calm-book.png`), `p6/` (`sheet-`, `endwall-`, `sound-`, `lobby-`,
`terrace-`, `fit-`, `zoom-`, `whole-<theme>.png`) and `review/` (mine: `fit-pink-venom.png`,
`fit-euphoria.png`, `crop-pink-venom.png`).
