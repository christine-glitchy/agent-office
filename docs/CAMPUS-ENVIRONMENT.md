# Campus environment

Owner: Agent 01 (design), Agents 02 and 03 (art and code). As built on 2026-12-15, in
`src/campus/layout.ts` (map) and `src/campus/art.ts` (art). Used by PINK VENOM, DREAM, EUPHORIA and
MIDNIGHT; Summer uses the original office (`src/office/layout.ts`).

## Map

```
 hedge ─────────────────────────────────────────────────────────────────
  PERFORMANCE CENTRE      SOUND LAB         THE STYLING ROOM   (doors face down)
 ════════════════ main path, lamp posts both sides ══════════════════════
  COMEBACK CAFÉ ══ STARSHIP LOBBY ══ ARTIST LOUNGE           (doors face up and sideways)
  DREAMSCAPE terrace, behind the lobby: beds · tables · arch · stage · frame · beds
 hedge ─────────────────────────────────────────────────────────────────
```

- Tiles are 16 px. Compact and landscape (D32, `docs/specs/compact-campus.md`): 38 tiles tall
  whatever the number of studios; buildings grow sideways, so the width grows (64 tiles with one
  studio, 73 with one per department). The world opens fitted to the window.
- Outdoors: lawn, paved paths (three wide), the timber terrace. Trees, shrubs and wildflowers are
  placed deterministically, only on lawn with lawn all round, so no path is narrowed.

## Buildings

**Department buildings** (Performance Centre, Sound Lab, The Styling Room, Artist Lounge). Each
department is a building; each repo or folder in that department is a **studio** in it: two
rows of rooms either side of a two-tile corridor, entered through a small hall behind the front
door. More studios make a building longer, never taller. Each building has, from the door: its studios (a row of desks, one per agent plus
a free one; a busier studio is wider, never deeper), a **+ New studio** plot (adds a folder
straight into that department), and its own space:

| Building | Studio touches | Its own space |
| --- | --- | --- |
| Performance Centre | mirror wall, speaker | Rehearsal room: mirror wall, speakers, tape marks, choreography screen |
| Sound Lab | acoustic panels, rack, mic | Vocal booths: two booths, mixing desk with headphones, rack, mic |
| The Styling Room | mood board, dress form, vanity | Costume storage: clothes rails, hat-box shelf, dress form, makeup station |
| Artist Lounge | photos, gacha, plush | Karaoke & games: karaoke screen and mic, games set-up, beanbags, bookcase, sofa, table |

A room's department is picked in the Team panel, or follows a rotation ("Auto").

**Starship Lobby**: four doors (main path, plaza, café, lounge). Reception with the chief of staff;
the IDOLVERSE star medallion in the marble; the **executive office** (the user starts here: executive
desk, chair, bookcase, plants); the management workspace (two dashboard desks) under the live
**activity wall** (LIVE, counts of working, needs you and done, a light per agent); the visitors'
waiting area; the hall of fame (trophy cases).

**Comeback Café**: kitchen behind the counter (range, fridge, menu board, tiled floor), coffee
counter and dessert case, two vending machines, six tables, a fan corner with cardboard **standees**
of the user and the chief of staff wearing their current looks.

**Dreamscape** (terrace): stage with spotlights, speakers and benches; a flower arch to walk
through; a giant photo frame; parasol tables; raised flower beds; lamp posts strung with lights.

## Outsides

Each building's outer walls carry its roofline colour; its front has windows in its own material:
lobby glass, Performance timber, Sound Lab charcoal panels with an on-air light, Styling blush and
gold, Lounge lavender, café cream brick under a striped awning. Short end walls have their own
facade (C3). Outside doors have glass frames and a doormat. The boundary is a clipped hedge.
Inside, each building's corridor is a hallway with a runner, skirting, door frames, wall details and
name plates over the doorways (C4, C5).

## Invariants (tested in `src/office/layout.test.ts`)

From where the user starts, for every campus size and department mix: Raggy, every door, every desk
(seated, hiring and waving spots), every plot, every building's space and every piece of furniture
can be reached; every path between two buildings ends in a door at both ends; every building joins
the paths without crossing the lawn.

## Extending it

A new building type means: a department in `src/campus/departments.ts`, its floor tile and
furnishing in `layout.ts`, its art and facade in `art.ts`, and the tests extended. A new decoration
means a sprite in `CAMPUS_ART` and a placement that keeps the invariants.

## Phase 2 proposals

**C1 and C2 are built** in part (P3, D34, commit `3e5da8a`): the sky, and the lamp and bulb glows.
As-built values and the review's tweaks (the moon's position, Summer's horizon, glow strength) are
in `DESIGN-SYSTEM.md`, "Sky and light" and "Visual acceptance review". Every theme got a crescent
moon (MIDNIGHT's full moon was not built); window light and the time-of-day tint were not built.
**C3–C7 are built** (P6, D35, commits `831b897` art and `6e94000` wiring); each section below starts
with what was built, then keeps the original proposal. Agent 01's review (accept with tweaks: plates
against name tags at fit, truncated room plates, PINK VENOM's runner, the moon bench's feet, the red
booth and on-air lights) is in `DESIGN-SYSTEM.md`, "Visual acceptance review (P4–P6)". Screenshots referenced:
`/private/tmp/claude-501/-Users-Christine/ab1e0ec0-7001-4e5b-8ddd-b59da426ef61/scratchpad/p2/`
(`*-fit.png`, `dream-zoom.png`, `euphoria-zoom.png`).

Rules for all of them: drawn in code from the palette, so every campus theme repaints them;
one-pixel outlines; whole-pixel scale; no smooth gradients inside sprites (glows are stepped bands);
static things go into the pre-rendered floor or a cached canvas, never rebuilt per frame; anything
that twinkles uses the existing 4 fps quiet tick and stops under `calm`; name tags, status badges and
the activity wall are drawn after (over) every new layer; the reachability invariants above still
hold.

### C1. Sky round the campus (P3, small)

Today the window outside the map is a flat `--void` (about a third of the window at the fit zoom).
Proposed: a per-theme sky, pre-rendered once per theme and window size and drawn with one
`drawImage` in place of the `fillRect` in `world.ts`'s `draw`:

| Theme | Sky, top to bottom | Stars and moon |
| --- | --- | --- |
| PINK VENOM | black lacquer to deep plum | sparse pink and silver stars, a thin silver moon |
| DREAM | lavender to blush | pearl stars, a pale crescent |
| EUPHORIA | powder blue to cream | few, rose-gold stars; a sun-washed haze at the bottom |
| MIDNIGHT | navy to violet | the densest field, electric-blue and white stars, a full moon |
| Summer | sunset pink to warm peach | a few early stars; it applies to the dream house's void too |

Stars are 1–2 art-pixel dots and four-point sparkles placed deterministically (seeded, like the
trees), on whole art pixels. New palette fields: `sky`, `skyHi`, `star`.

### C2. Soft light (P3, small)

- **Lamp and string-light glows**: a stepped pixel halo (three bands, falling from about 25% to 8%
  alpha) under each lamp-post head and each string-light bulb, pre-rendered as one sprite per theme.
  Drawn under people and tags.
- **Window light**: building windows on the facades get a warm or cool inner pane (palette `glow`),
  so the buildings look lit from inside.
- **Time-of-day tint** (decision 8 in `DESIGN-SYSTEM.md`): one translucent `fillRect` over the floor
  and props, at most 10%, before people and tags are drawn; it changes only when the hour band does.
  Default proposal: a fixed mood per theme (MIDNIGHT night, the others golden hour), not the clock.

### C3. Facade variant for the short end walls (P6, medium) — BUILT

**As built** (`endWallTile` in `art.ts`, chosen in `facadeTile` when the wall runs vertically): the
building's material on the outdoor side and its roofline colour on the inner side, a narrow window
every third tile, a pilaster where the wall turns a corner, and a drainpipe (lobby, Sound Lab,
Styling Room) or ivy (Performance Centre, Lounge, café) down the outer edge. Reviewed: accept.

The short end walls of the department buildings, the café and the lounge reuse the long-wall facade
and read as flat strips. Proposed: an end-wall facade with a corner pilaster in the roofline colour,
one narrow window per three tiles in the building's material, and a drainpipe or ivy accent
(Performance timber, Sound Lab charcoal panel, Styling blush, Lounge lavender, café cream brick).
In `facadeTile` (`art.ts`), chosen when the wall runs vertically.

### C4. Wall sign plates for corridor room names (P6, medium) — BUILT

**As built** (`plate()` in `world.ts`, colours from `plateColours()`): every occupied studio's name
and every building's own space (Rehearsal Room, Vocal Booths, Costume Storage, Karaoke & Games) is
on a small rounded plate over its doorway, drawn in screen space in Archivo 650 (11–14 px with zoom),
with a one-pixel rim. A studio that needs you keeps its red tag instead (plates never carry
status); vacant plots keep their "+ New studio" tag; buildings and open spaces keep their pills.
When labels are compact (fit zoom) plates drop to 8.5 px and shorten with "…" to 4.5 tiles. Not in
the 3×5 pixel font. Palette fields `plate`, `plateEdge`, `plateInk`:

| Theme | Plate | Rim | Lettering |
| --- | --- | --- | --- |
| PINK VENOM | pearl `#f4f1f6` | `#9d96a6` | `#1d1720` |
| DREAM | pearl `#fbf9fe` | lavender `#9d88d0` | `#3b3354` |
| EUPHORIA | rose-gold brass `#efcfae` | `#b98270` | `#4f3238` |
| MIDNIGHT | brass `#d9bd78` | `#8a6a2e` | navy `#1a1c3d` |
| Summer | pearl `#fff4f8` | `#e7a9c4` | `#6a3a57` (unused: the dream house has no plates) |

Review tweaks (open): at fit, studio plates overlap the name tags of the agents seated nearest the
wall, and room plates truncate badly ("REHEARS…"); lower compact plates to the old pill position at
9 px and hide amenity plates when compact.

Today a building's own space (REHEARSAL ROOM, VOCAL BOOTHS, COSTUME STORAGE, KARAOKE & GAMES) is named
with the same accent pill as the building itself, and studio names (api, web-app) are dark tags
like people's name tags, floating over the corridor wall. Proposed: a small pixel plate mounted on the wall above
each room's doorway (pearl or brass by theme, ink lettering in the 3×5 pixel font at whole
pixels, or Archivo at close zoom), so building names (pills, outside) and room names (plates, inside)
have different weights. At the fit zoom the plates can drop to a short label or hide (the building
names stay), to avoid collisions. A studio's **needs-you** tag keeps its red pill: plates never carry
status.

### C5. Corridors that read as hallways (P6, medium) — BUILT

**As built** (`corridorTile` and the corridor walls in `art.ts`; the floor gets the layout): a runner
in the palette's `hallRug` down the middle of each building's corridor, following its shape round
the entrance hall, three pixels in from the walls, bordered in the accent (deepened where the runner
is pale), with a woven fleck; one-pixel skirting in the wall cap's accent; door frames at doorways;
on the corridor face of the rooms opposite, a wall detail by building (Performance Centre a star
poster, Lounge a heart poster, Sound Lab a framed gold record, Styling Room an oval mirror, or a
sconce with a stepped glow), two tiles left of each doorway and every fourth tile along long blank
stretches, never where a side wall meets. No walkable tile changed.

| Theme | `hallRug` |
| --- | --- |
| PINK VENOM | `#25202a` black lacquer (review: → `#3f2b3a`, it reads as a hole at fit) |
| DREAM | `#f4d4e1` blush |
| EUPHORIA | `#cfe3f2` powder blue |
| MIDNIGHT | `#6a4fc9` violet |
| Summer | `#f9cfe1` (unused) |

Today: a flecked runner on a light strip (`corridorTile`). Proposed: a runner with a bordered edge in the
building's accent; one-pixel skirting where the corridor meets a room wall; door frames at each
room's doorway; and every few tiles a wall detail chosen by department (a framed poster, a wall
sconce with a small stepped glow, a gold-record frame in the Sound Lab, a mirror in the Styling
Room). Wall details sit on wall tiles only, so no walkable tile changes.

### C6. Celestial touches (P6, small each, pick any) — BUILT

**As built**, all still (nothing moves, so nothing changes under Reduce Motion):

- Lamp-post finials: a star in DREAM, a crescent in MIDNIGHT, a heart in PINK VENOM and EUPHORIA;
  Summer as before.
- A `moon-bench` prop (2 × 1 tiles, blocking): a crescent in the sky's moon colour with an accent
  cushion, two craters and a star on its tip, at the left end of the stage's front row in place of
  a bench (`layout.ts`; tested: one per campus). It has no legs (review: add two feet).
- A garland of `garlandStar()`s on a dark string, sagging from the photo arch to the stage, one
  star about every 14 art px (`world.ts`). The terrace's string lights are now warm white, pink and
  two theme colours (no status blue or green).
- The lobby's star medallion: a faint stepped glow, three bands of lamplight (22%, 13%, 6%), kept
  clear of the name below it.
- Lawn sparkles: still four-point sparkles in the theme's star colour on lawn tiles beside the paths
  (about 8% of them; 20% in MIDNIGHT), never under a prop.
- Also from the same art batch, for the interface (P5): `ornament()` (star, moon, heart) and
  `emptyArt()` (inbox, team, screens, book) in `art.ts`.

- Lamp posts with a small star or crescent finial (DREAM, MIDNIGHT) or a heart (PINK VENOM,
  EUPHORIA).
- On the Dreamscape terrace: a crescent-moon bench, and a star garland between the arch and the stage.
- The lobby's star medallion gets a faint stepped glow.
- A few still four-point sparkles on the lawn by the paths, in palette colours, more of them in MIDNIGHT.
- All original shapes: generic stars, moons and hearts only, nothing derived from SKZOO, BT21 or any
  other character.

### C7. Status colours out of the decoration (P6, small) — BUILT

**As built:** none of `#7cb9e0`, `#f07b6b`, `#8fd6a0`, `#e5b567` (or `#bf3a2c`) is left in
`src/campus/art.ts` or `src/office/art.ts`; the cans, macarons and screen bars use the palette's
`rugs` and accent colours. Review follow-up: two older red lights, `#ff5a6e` (the vocal booth's
recording light and the Sound Lab's on-air light), still read as needs-you dots at fit; proposed →
warm lamp `#ffc96a`.

`art.ts` paints decoration with the status colours (`#7cb9e0`, `#f07b6b`, `#8fd6a0`, `#e5b567`:
the vending machines' cans, the café's macarons, screen bars, at about lines 281, 566, 611, 664,
731, 750, 759, 762, 795). Proposed: the palette's `rugs` and accent colours instead, so red, blue
and green on the map mean status and nothing else.
