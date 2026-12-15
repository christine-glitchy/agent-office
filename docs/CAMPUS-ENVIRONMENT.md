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
gold, Lounge lavender, café cream brick under a striped awning. Outside doors have glass frames and a
doormat. The boundary is a clipped hedge.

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
**C3–C7 are proposals only (Agent 01, 2026-12-15); nothing in them is built or decided.** They belong to
workstreams P3 (sky and light) and P6 (campus art) in `DESIGN-SYSTEM.md`, "Phase 2 proposal",
which also has the audit evidence, risks and the Product Owner's decisions. Screenshots referenced:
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

### C3. Facade variant for the short end walls (P6, medium)

The short end walls of the department buildings, the café and the lounge reuse the long-wall facade
and read as flat strips. Proposed: an end-wall facade with a corner pilaster in the roofline colour,
one narrow window per three tiles in the building's material, and a drainpipe or ivy accent
(Performance timber, Sound Lab charcoal panel, Styling blush, Lounge lavender, café cream brick).
In `facadeTile` (`art.ts`), chosen when the wall runs vertically.

### C4. Wall sign plates for corridor room names (P6, medium)

Today a building's own space (REHEARSAL ROOM, VOCAL BOOTHS, COSTUME STORAGE, KARAOKE & GAMES) is named
with the same accent pill as the building itself, and studio names (api, web-app) are dark tags
like people's name tags, floating over the corridor wall. Proposed: a small pixel plate mounted on the wall above
each room's doorway (pearl or brass by theme, ink lettering in the 3×5 pixel font at whole
pixels, or Archivo at close zoom), so building names (pills, outside) and room names (plates, inside)
have different weights. At the fit zoom the plates can drop to a short label or hide (the building
names stay), to avoid collisions. A studio's **needs-you** tag keeps its red pill: plates never carry
status.

### C5. Corridors that read as hallways (P6, medium)

Today: a flecked runner on a light strip (`corridorTile`). Proposed: a runner with a bordered edge in the
building's accent; one-pixel skirting where the corridor meets a room wall; door frames at each
room's doorway; and every few tiles a wall detail chosen by department (a framed poster, a wall
sconce with a small stepped glow, a gold-record frame in the Sound Lab, a mirror in the Styling
Room). Wall details sit on wall tiles only, so no walkable tile changes.

### C6. Celestial touches (P6, small each, pick any)

- Lamp posts with a small star or crescent finial (DREAM, MIDNIGHT) or a heart (PINK VENOM,
  EUPHORIA).
- On the Dreamscape terrace: a crescent-moon bench, and a star garland between the arch and the stage.
- The lobby's star medallion gets a faint stepped glow.
- A few still four-point sparkles on the lawn by the paths, in palette colours, more of them in MIDNIGHT.
- All original shapes: generic stars, moons and hearts only, nothing derived from SKZOO, BT21 or any
  other character.

### C7. Status colours out of the decoration (P6, small)

`art.ts` paints decoration with the status colours (`#7cb9e0`, `#f07b6b`, `#8fd6a0`, `#e5b567`:
the vending machines' cans, the café's macarons, screen bars, at about lines 281, 566, 611, 664,
731, 750, 759, 762, 795). Proposed: the palette's `rugs` and accent colours instead, so red, blue
and green on the map mean status and nothing else.
