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

As built, these aren't one set (checked 2026-12-15): the world uses the values above
(`src/office/world.ts`), but the HUD's dots use blue `#6fb5e0` and green `#7cc596`, and status
*text* in dialogs uses `--red` `#c4463a`, `--green` `#2f7350` and the theme's `--blue`. In
PINK VENOM, EUPHORIA and Summer that `--blue` is pink or rose, and in DREAM it's lavender, so "working" text
isn't blue there. Summer sets no `--focus`, so it inherits `:root`'s `#7fb6d8`.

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
never by colour alone; WCAG AA contrast as the target (audited 2026-12-15, below: not yet met).

## Open design work (proposals, not decisions)

- A contrast audit of every theme's text and status colours. Done 2026-12-15, see the audit below.
- Spacing and radius scales written down as tokens (today they're values in `styles.css`). Proposed
  in P4 below.
- "Celestial" details and soft gradients for the dreamy direction, balanced against crisp pixel art.
  Proposed in P3, P5 and P6 below.

## Audit (2026-12-15)

By Agent 01, at the start of Phase 2 (D33). **These are findings, not changes:** nothing in the app
has been changed.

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

## Phase 2 proposal (awaiting approval)

**Everything in this section is a proposal.** Nothing is built until the Product Owner approves it,
workstream by workstream. Scope is refinement (D24, D33): the same campus, the same five themes,
the same layout, interactions and status meanings. Ordered smallest valuable first; each can be
approved and shipped alone, except that P5 builds on P1 and P4.

Common to every workstream: every theme, Summer included; status (needs you, working, done) stays
the strongest colour on screen and keeps its marks; pixel art stays crisp (whole-pixel scale,
`imageSmoothingEnabled = false`, one-pixel outlines, no smooth gradients inside sprites); anything
that moves stops under Reduce Motion (`calm`, `prefers-reduced-motion`); no new dependencies; the
contrast script is re-run on every theme, and every theme is screenshotted at the fit zoom and close
up before and after.

### P1. Readable everywhere: contrast and status tokens (S)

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

### P2. A calmer top bar and HUD (S)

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

### P3. Sky and soft light on the campus (S–M)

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

### P4. Design tokens: one scale for space, shape, type and motion (M)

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

### P5. Dreamy dialogs and panels (M; after P1 and P4)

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

### P6. Campus art: halls, plates, facades and celestial touches (M–L)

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
