# Phase 3 batch 3: art proposal (decorations, seasons, weather)

Agent 02 (Character & Asset Designer), 2026-12-16, under D41. **A proposal: nothing here is approved
or built.** Agents 01 (design), 05 (calendar, unlocks) and 07 (technical plan) are proposing in
parallel; where their specs set names, dates, slots or data shapes, theirs win and this adapts.
Original art only: generic stars, moons, hearts, clouds, plants and props, nothing modelled on
SKZOO, BT21 or any other brand or character.

Read for this: `CHARACTER-SYSTEM.md` (C-P9), `CAMPUS-ENVIRONMENT.md` (C1–C7 rules),
`GAME-MECHANICS.md` (P5, P6, Phase 3 option B), `phase3-architect-plan.md` §2.4, §4, §7, and the art
code (`src/campus/art.ts`, `src/office/art.ts`, `world.ts` `standee()` and `draw()`, the tick).

## 0. Ground rules (all three parts)

- **Drawn in code, in `P`.** Every item, seasonal variant and weather tile is drawn in code from
  the theme palette (`P`, `skyColours()`, `accent()`), with the one-pixel `P.outline`, at whole art
  pixels, stepped (no smooth gradients inside sprites). **No PNGs**: no item needs one, and code
  repaints itself for every theme. (A committed PNG would only be considered for something code
  can't draw well; none is proposed.)
- **Status colours stay unique.** New art never uses `STATUS` hexes or anything close to them. A new
  test helper `statusSafe(col)` rejects any opaque colour within about ΔE 15 of `needs`, `working`,
  `done` or `needsTag`; every seasonal, weather and decoration palette passes it in all five themes.
  (Example it catches: MIDNIGHT's `lampShade[0]` `#8fc4ff` sits near working blue, so MIDNIGHT's
  fairy lights use violet and white.)
- **Layer order unchanged at the top.** Name tags, status lights and badges, plates, bubbles,
  emotes and the activity wall stay drawn over every new layer.
- **Indoors stays dry.** Weather falls only on outdoor tiles (lawn, path, deck, hedge) and the sky.
  Status lives indoors (desk screens, tags at desks, the activity wall), so weather never covers it.
- **Cheap and cached.** Static art goes into the floor layer or a per-theme cache (`cached()`), keyed
  by theme and season; nothing is rebuilt per frame. Moving things step on the existing 4/s quiet
  tick and never make the world redraw faster (§3.2).
- **Reduce Motion (`calm`)** shows still frames everywhere.
- **Summer's dream house** shows no decorations, seasons or weather (CHARACTER-SYSTEM rule; P6
  "not Summer's dream house"). It's an endless summer by design. See decision 5.
- **Nav unchanged.** No item or season changes which tiles are walkable; slots and their blocking
  are fixed in `campus/layout.ts` whatever stands in them; `layout.test.ts` reachability holds.

## 1. Decorations

### 1.1 Slots and footprints (fits Agent 07's §4 and Agent 01's slot choice)

Two slot types, so every item fits any slot of its type:

| Slot type | Footprint | Item size limit | Where (Agent 01 picks the spots) |
| --- | --- | --- | --- |
| `floor` | 1 × 1 tile, fixed blocking set by the layout | ≤ 16 px wide, ≤ 32 px tall (`up` ≤ 16) | café fan corner (the two standee spots), lobby waiting area, lounge, terrace edges |
| `wall` | on a wall face, 1 or 2 tiles wide, no floor footprint | ≤ 32 × 16 px | corridor walls (beside C5's wall details, never replacing a plate), café, lobby |

Proposed cap (Agent 01 decides): about 10 floor and 4 wall slots per campus (Agent 07's budget is
≤ 12 slots; I'd stay inside it). An empty slot draws nothing (no markers on the map; the picker
shows them, decision 8).

### 1.2 Original items (14: 6 starter, 5 earnable, 3 Year-End)

All in `P`; "accent" = `P.chair`/`P.chairHi`; "lamp" = `P.lampShade`; "sky" = `skyColours()`.
Motion is always on the 4/s tick and still under `calm`.

| Id | Set | Slot | Size (px, before outline) | What it is | Palette | Motion |
| --- | --- | --- | --- | --- | --- | --- |
| `star-lantern` | starter | floor | 14 × 30 | Slim post with a paper lantern, star cut-out | lamp, outline post; small `bulbGlow` under it | none (glow is still) |
| `plush-pile` | starter | floor | 16 × 14 | Three round plush blobs (star, cloud, heart), sleepy faces | `rugs[0]`, `rugs[3]`, `rugs[5]` | none |
| `flower-planter` | starter | floor | 16 × 16 | Square planter with blooms | `pot`, `leaves`, `BLOOMS()` | none |
| `balloon-bunch` | starter | floor | 14 × 30 | Three balloons (heart, star, round) on strings, weighted | `rugs`, accent, glint white | none |
| `polaroid-string` | starter | wall 2 | 30 × 12 | Four blank polaroids pegged on a string (pictures are abstract colour blocks) | `stone[1]`, `rugs` | none |
| `neon-heart` | starter | wall 1 | 14 × 12 | Neon heart outline on a dark backboard | `accentHi`, lit 1 px core | none |
| `fountain` | earned | floor | 16 × 20 | Small round birdbath fountain with a star spout | `stone`, water `mix(sky, white)` | 2-frame ripple; still when calm |
| `mirror-ball` | earned | floor | 14 × 32 | Mirror ball on a slim stand | `stone`, glints `star` | 4-phase glint (like the sky's twinkle groups); still when calm |
| `cloud-lamp` | earned | floor | 16 × 24 | Floor lamp with a cloud shade | `stone[1]` shade, `lampGlow` tint | none |
| `neon-moon` | earned | wall 1 | 14 × 14 | Neon crescent and star | `moon`, `lampShade[0]` (MIDNIGHT: `star`) | none |
| `lightstick-vase` | earned | floor | 12 × 22 | Vase of three generic lightsticks (heart, star, round heads) | `rugs`, accentHi | none |
| `snow-globe` | Year-End | floor | 12 × 16 on a 14 × 4 plinth | Glass dome with a tiny original campus star tower and snow | `stone`, `sky`, accent base | 4-frame flake swirl; still when calm |
| `trophy-display` | Year-End | floor | 16 × 28 | Pedestal with a star-topped trophy and a ribbon | `GOLD` set already in `art.ts`, accent ribbon | none |
| `garland` | Year-End | wall 2 | 32 × 10 | Evergreen garland with stars and bows | `leaves[2]`/`[0]`, `lampShade[0]`, accent | none |

The "ON AIR" sign from P5's example list is dropped on purpose: neon-red "on air" reads as a
needs-you light at fit (the review already flagged the Sound Lab's red light). Which extras are
earned by what is Agent 05's mapping (option B: campus play only); the Year-End three follow P6
(collectable in season, choosable with ordinary stamps or Open-all any time after).

### 1.3 Any character as a decoration (never locked, any collection)

The three kinds work for drawn figures, the original collection (C-P10, when it exists) and
imported characters alike. Imported art is **only ever cut at runtime** from the sheet the app has
already loaded from the app data folder: nothing is written to disk, committed or embedded, and
caches are in memory, keyed by character id and theme.

| Kind | Slot | Built from | Art added (original) |
| --- | --- | --- | --- |
| `standee` | floor | the character's `down-0` frame | today's `standee()` generalised from `you`/`cos` to any character id: white card edge, cardboard stand, shadow. The two café standees keep their current meaning (decision 7). |
| `poster` | wall 1 | the character's 32 px portrait | a frame 36 × 40: `stone[0]` mat, accent border, one star sticker in a corner; no name text (unreadable at fit) |
| `plush` | floor | a **mini**: the body shrunk 2:1 at runtime (each 2 × 2 block opaque if ≥ 2 of 4 pixels are, colour = average of the opaque ones), outlined | a round cushion 16 × 6 in `rugs[3]` under it. Replaced by an importer `small` cut if C-P8 adds one (decision 6). |

Drawn figures (18 × 26) are already small: their plush is the figure itself, and its poster is
`portraitURL`'s canvas. Docs and screenshots of character decorations use drawn or original
characters only (`?builtin`), never the user's imported ones.

### 1.4 Ids

- Original items: `CAMPUS_ART`-style kebab-case kinds (`star-lantern`). Catalogue ids for saved data
  (`wardrobe.decor` values) as proposed to Agent 07: `item/<kind>` for original items and
  `<kind>/<characterId>` for characters (`standee/crew:s07`, `poster/s07`), split on the first `/`.
  Character ids use `:` and never `/`, so the two never collide. Agent 07 owns the final shape.

## 2. Seasons

Assumed calendar (Agent 05 sets the real one): **spring, summer, autumn, winter**, with the
**Year-End Awards** (15 Dec – 7 Jan) drawn as winter plus its event dressing. Seasons never change
the sky's colours: the theme's mood stays the theme's (D34).

### 2.1 What changes, by season

| | Spring | Summer | Autumn | Winter | Year-End Awards (winter +) |
| --- | --- | --- | --- | --- | --- |
| **Lawn** (floor layer) | flower dots ×2; petal flecks on path edges in `leaves[3]` | as today | base mixed 20% toward a warm ochre; leaf litter (2 × 1) on lawn and path edges | snow drifts on about 50% of lawn (soft-edged patches from `hash01`), 1 px shadow edge; a snow ridge along path edges | same |
| **Paths, deck** | as today | as today | a few leaves | swept clear; deck dusted at its edges only | **carpet** (below) |
| **Trees, bushes** | crown dotted with blossom in `leaves[3]` (~20%) | as today | crown recoloured toward an autumn triad, mixed 50% with the theme's leaves so each theme keeps its identity | crown stays green, top rows of each round snow-capped | same |
| **Hedge** | small blooms | as today | a few warm leaves | snow cap on top row | same + fairy lights along the top every 6 px |
| **Lamp posts** | ribbon bow under the head (`rugs[0]`) | as today | as today | finial snow-capped | fairy lights spiralling the post (1 px bulbs every 4 px), a wreath at the head |
| **Flower beds** | fuller blooms | as today | warm-toned blooms | snow mounds with evergreen sprigs | + a bow on each corner |
| **Terrace** | | | | | a banner over the stage (pixel font "AWARDS", accent and gold); existing spotlights stay |
| **Lobby approach** | | | | | **carpet** from the main path to the lobby's front door, 2 tiles wide, gold rope edges, baked into the floor layer (a decal: walkable as before) |

Colours, per theme, derived at runtime (none hard-coded per theme except where noted):

- **Snow** `mix("#ffffff", sky.skyHi, 0.08)`, shadow `mix(snow, sky.sky, 0.3)`. In MIDNIGHT the snow
  is mixed 25% toward the sky so it doesn't glare at night. In the pale themes (DREAM, EUPHORIA:
  paths near white, lawn pale) paths stay clear and the shadow edge carries the read; drifts never
  cover more than half the lawn, so the lawn and path shapes stay legible at fit.
- **Autumn triad**: `mix(theme leaves, ["#c8893f", "#a85d34", "#e0b35a"], 0.5)`, then `statusSafe`.
  The pure ochre `#e5b567` (C7's retired amber) is avoided.
- **Fairy lights**: warm white `#fff1c8`, `lampShade[0]`, `accentHi`; any that fail `statusSafe` are
  swapped for white or `rugs[0]` (MIDNIGHT: violet and white). Steady when calm, otherwise a slow
  4-phase twinkle on the quiet tick, as the string lights do today.
- **The "red" carpet** is the theme's accent deepened, with gold rope (decision 1): a true red would
  sit beside needs-you red on the busiest path.

### 2.2 How it's built

- Season is an input to the floor art: `campusTile`/`campusFloor` and the sprite functions read the
  current season (as they read `currentTheme()`); caches key on `${theme}:${season}`. The floor
  layer is rebuilt only when the season changes (checked at launch and on the date rolling over),
  so per-frame cost is zero.
- Sprites with seasonal variants (tree, bush, lamp post, hedge tile, flower bed) are separate
  functions per season where the shape changes, a recolour where it doesn't.
- The seasonal look follows a setting (P6: "can be switched off"); off draws today's art.

## 3. Weather

### 3.1 Kinds

| Weather | Seasons (default) | How it's drawn | Look | Under Reduce Motion |
| --- | --- | --- | --- | --- |
| **Snow** | winter, Year-End | overlay, two pattern layers (far: 1 px flakes, 2 px a step; near: 2 × 2 flakes, 4 px a step, 1 px sideways sway by step parity) | snow colour above, at 0.85; in DREAM/EUPHORIA each near flake gets a 1 px shadow pixel at 25% so it reads on pale paths and sky | one still frame, half density |
| **Rain (soft)** | spring, autumn, rarely | overlay, one pattern layer: 1 × 4 streaks slanted 1:4, 6 px a step; plus a cached ground layer (wet sheen dots and a few puddle ellipses on paths) | streaks `mix(sky.sky, "#ffffff", 0.5)` at ≤ 0.35 alpha, never dots (so never reads as a status light) | still streaks, half density; puddles stay |
| **Petals** | spring | overlay, one layer: 2 × 2 and 3 × 2 petals, 2 px down and 1 px sway a step | `leaves[3]` (each theme's bloom: pink, lavender, violet) and a lighter tone | still, half density |
| **Leaves** | autumn | as petals, slower (1–2 px a step), the autumn triad | | still, half density |
| **Sun shafts** | summer | still sprites on lawn, after the floor and under props (like `lampGlow`): stepped diagonal bands, 3 bands at 10%, 7%, 4% | `mix(lampLight, "#ffffff", 0.4)`; in MIDNIGHT (night mood) replaced by **fireflies**: 8–12 dots on lawn, 4-phase twinkle | already still; fireflies still |
| **Clear night** | any, MIDNIGHT and PINK VENOM | the sky as today, plus one shooting star across the sky band about every 90 s (4 frames, one per tick) | `star` colour | none |
| **Mist** | not proposed for v1 | would be two translucent bands; any fog over the map lowers contrast everywhere, including people's tags' surroundings | | |

Weather is ambience only: no gameplay, no reward, no notification. Where it comes from (a
deterministic pick from the date, a manual choice, or off) is Agent 05's and 07's; a real-weather
source would be an external service and needs its own approval (D41).

### 3.2 Frame budget

- **No extra frames.** Weather never sets `dirty` or `animated`. Its frame is
  `Math.floor(now / 250) % LOOP`: at the quiet 4/s each redraw shows the next step; at 12/s or 60/s
  the step still changes 4 times a second, so the speed is the same at every rate.
- **One small tile per layer**, 64 × 64 art px, drawn once per theme and weather and cached
  (≈ 16 KB each). Each redraw: at most 2 `fillRect`s with a `CanvasPattern` per layer, offset by the
  step and anchored to the world (so walking doesn't drag the weather), inside a `Path2D` clip of
  the sky plus the outdoor tiles, built once per layout. Rain adds one `drawImage` of its cached
  ground layer.
- **Density caps**, tested on the tile: snow ≤ 3% of tile pixels opaque per layer, rain ≤ 2%,
  petals and leaves ≤ 1.5%.
- Target ≤ 0.5 ms per draw at fit on the Product Owner's Mac (QA measures with `performance.now`
  over 100 draws, with and without weather).
- Drawn after people and props, before every label and status mark; the snow globe, fountain and
  mirror ball are sprites with frames and follow the same 4/s step.

## 4. Naming, files and order

**Naming**: kebab-case kinds (`star-lantern`, `snow-globe`), as `CAMPUS_ART`; seasons `spring`,
`summer`, `autumn`, `winter`, event `awards` (Agent 05's ids win); weather `snow`, `rain`, `petals`,
`leaves`, `sun`, `fireflies`, `shooting-star`. Exported art functions: `decorSprite(kind)`,
`characterDecor(kind, frames|portrait)`, `weatherTile(kind, layer)`, `weatherGround(kind, layout)`.

**Files** (Lead Developer assigns): `src/campus/art.ts` is 2,190 lines, so I propose two new files I
would own: `src/campus/decor-art.ts` (items, frames for character decorations, the runtime mini) and
`src/campus/weather-art.ts` (weather tiles, sun shafts, fireflies, `statusSafe`). Seasonal ground
and sprite variants stay in `art.ts`. Wiring in `world.ts` (generalised `standee()`, slots, weather
pass) is Agent 03's; slots in `layout.ts` are the campus owner's; tests Agent 06's.

**Order I'd draw in** (the Awards season is on now, until 7 January):

1. Winter ground and Year-End dressing (snow, fairy lights, carpet, banner) and snow weather, so
   the season can ship while it's still on.
2. Character decorations (generalised standee, poster frame, plush cushion and runtime mini).
3. The 6 starter items, then the 3 Year-End shelf items.
4. The 5 earnable items.
5. Spring (petals, blossom, soft rain), then summer (sun shafts, fireflies), then autumn (leaves).

Each step ends with screenshots in all five themes at fit and close zoom, calm and not, for Agent
01's review, and `npx tsc --noEmit` and `npx vitest run`.

**Tests** (Agent 06): every new colour passes `statusSafe` in all five themes; no `STATUS` hex in
the new files; item sprites fit their slot type's limits; weather tiles under their density caps;
weather frame deterministic from `now`; seasonal floor leaves every tile's walkability unchanged;
the runtime mini on a generated fixture (never the real pack).

## 5. Risks and decisions for the Product Owner

Risks:

- **Snow in the pale themes** (DREAM, EUPHORIA): white on near-white paths. Mitigated by clear
  paths, shadow edges and the 50% cap; Agent 01 judges at fit.
- **Clutter**: decorations, seasonal props and weather together. Mitigated by the slot cap, no
  slot markers on the map and low-density weather; the seasonal look and weather each switch off.
- **Status contrast**: mitigated by "indoors stays dry", the layer order and `statusSafe`.
- **Imported plush quality**: the 2:1 runtime shrink may lose detail on some figures; the team
  can't view the user's art, so the Product Owner judges in the preview.
- **Cache growth** across themes and seasons: caches keyed by theme and season, cleared on change
  like `cached()` does today.
- **Calendar mismatch**: dates and hemisphere are Agent 05's; the art takes a season id only.

Decisions (my recommendation in bold):

1. **Awards carpet colour**: **the theme's accent deepened, with gold rope**, or a true red.
2. **Weather kinds for v1**: **snow, soft rain, petals, leaves, sun shafts, fireflies, shooting
   star; no mist**; or a smaller set (snow only for the Awards, the rest later).
3. **Reduce Motion**: **a still frame at half density**, or no falling weather at all (ground only).
4. **Rain at all?** It's the least "dreamy". **Yes, soft and rare, spring and autumn only**; or no.
5. **Summer's dream house**: **nothing seasonal**; or fairy lights on the palms during the Awards.
6. **Plush from any character**: **runtime 2:1 mini now**, later an importer `small` cut; or plush
   only for drawn and original characters until the importer cuts minis.
7. **The café's two standees**: **keep showing you and the chief of staff by default**, as slots you
   can change; or make them ordinary empty slots.
8. **Empty slots on the map**: **invisible** (seen only in the picker); or a faint floor mark.
9. **Drawn in code only, no PNGs**: **yes**.
10. **Character decorations always free**, never earned (GAME-MECHANICS principle 8): **confirm**.
