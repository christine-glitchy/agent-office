# Character system

Owner: Agent 02 (Character & Asset Designer). As built on 2026-12-15; Phase 3 batch 1 (D38) built; batch 2 part A (life, D39) built 2026-12-16.

## What exists

- **Drawn figures** (original): procedural people in `src/office/art.ts` (`figureFrames`), and the
  dogs Summer uses. Everyone without a character from a pack wears one.
- **The user's sprite pack** (imported, local only): the v1 importer cut the user's
  sprite sheet into figures and portraits and wrote `src/characters/pack/sheet.png` and
  `characters.json` (`{collection, height, characters: [{id, name, body, portrait}]}`). The current
  pack has 33 characters named "Idol 01" to "Idol 33" in the collection "IDOLVERSE Crew".
  `src/characters/pack/` is **git-ignored**: it never reaches the public repo. Importer v2 (below)
  writes collections to the app's data folder instead; `--migrate` turns this pack into `crew`.
- **Frames** (`src/characters/registry.ts`): from one standing pose, walk (lifted steps, mirrored
  for left), sit-and-type (top of the figure above the chair, with a typing bob) and wave, each
  outlined in the theme's outline colour; portraits for dialogs.
- **Life** (batch 2 part A, D39; see "Life: breathing, blinking and emotes" below): standing people
  breathe and drawn figures blink (`${dir}-idle`, `${dir}-blink` frames, scheduled by
  `src/characters/expressions.ts`); tiny original emotes (`emoteSprite` in `src/campus/art.ts`) pop
  over a head for 2 s on a real state change.
- **Looks** (`src/characters/looks.ts`): `looks` in `office.json` maps a person (`@you`, `@cos`, or
  an agent's name) to a character id, or `drawn`. Anyone without one is handed an unworn character
  (stable hash; shared only once all are worn). Choosing one never changes anyone else's.
- **Gallery** (`src/ui/CharacterGallery.tsx`, key C): pick a person, then a character; shows who wears
  what. The agent dialog's portrait opens it for that agent.
- **Standees**: the café's cardboard standees show the user's and the chief of staff's current looks.

## Rules

1. **Copyright**: no SKZOO, BT21 or other copyrighted characters, and no lookalikes, are drawn,
   scraped, traced or redistributed. Collections featuring them may use only official assets the user
   supplies or licenses, imported locally.
2. **Imported stays local**: imported art lives only in git-ignored folders and local builds; it is
   never committed, embedded in code, or published.
3. **Provenance is visible**: every collection is labelled **original** or **imported** in its data
   and in the gallery. (Not yet built: today's single pack has no label.)
4. **No identification**: the team never describes who imported characters depict.
5. **Existing looks are kept**: a format change must load the current `looks` and pack unchanged.

## Roles (planned, Phase 3, needs approval)

Every character can serve as:

- **Avatar**: the user or an agent wears it (exists today).
- **Companion**: a small character that follows its owner around the campus.
- **Campus decoration**: a standee, plush or poster placed in the world (standees exist for two
  people today).

## Importing a collection (importer v2, Phase 3 batch 1, D38)

In progress: the importer is built and tested; the app side (reading collections from the data
folder, grouped gallery, rename) is being built in the same batch. Until that ships, a new collection
won't appear in the app.

**Where collections live.** Each collection is a folder in the app's data folder, on this Mac only:
`~/Library/Application Support/com.raghav.agentoffice/characters/<collection>/`, holding
`collection.json` and one `sheet-<hash>.png`. Nothing there is in the repo or the built app, so
imported art never reaches GitHub. The importer refuses to write anywhere inside a git work tree
unless that folder is git-ignored.

**Add a collection** (Python 3 that comes with macOS; nothing to install):

```
python3 scripts/import-characters.py "path/to/sheet.png" --collection skzoo \
    --name "SKZOO" --licence "Official assets from …, for my personal use on this Mac" --source "…"
```

- The input is either a **sprite sheet** (transparent background, each character in its own spot;
  touching characters are split where they overlap least) or a **folder with one transparent PNG per
  character** (the file name becomes the character's name, e.g. `star_girl.png` → "star girl").
  In a folder, files with a second dot (`name.wave.png`) are skipped for now: poses come in a later
  batch.
- `--collection` is required: the folder name, 1 to 32 of `a-z`, `0-9`, `-`. One collection per id,
  so a second import can't overwrite another collection.
- **Licence note:** `--licence` is required for imported collections. Write one line in your own words
  on where the art comes from and the terms you have it under; it is stored with the collection and
  shown in the gallery. The team doesn't judge it. `--provenance original` (art you or the team made)
  doesn't need one.
- Optional: `--name` (display name; default the file or folder name), `--source` (free text),
  `--height` (art pixels tall in the office, default 40, at most 128), `--dry-run` (report only, write nothing),
  `--out <folder>` (a different characters folder, e.g. to try it somewhere temporary).
- Each character gets a 32 px portrait. New collections are **not** handed out automatically to
  people without a look; you choose them in the gallery (decision 1).
- Then press **Reload** in the gallery (C), or restart the app.

**Re-importing** (updated art, more characters): run the same command with the same `--collection`.
Every character carries a pixel signature, so the importer recognises figures even if the sheet is
reordered, and they keep their ids and names (and so everyone's looks). Matching goes: identical
signature first; then, for folder imports, the **same file name** (so a redrawn `alpha.png` stays
`alpha`'s id, however much it changed); then a **near match**: a figure of exactly the same width and
height whose signature differs only slightly (touched-up art). Every near match is printed with its
distance, in normal runs and in `--dry-run`, so you can check it; use `--dry-run` first if in doubt. New figures get new numbers;
figures that are gone are marked **retired**: whoever wears one keeps it, but it isn't offered or
handed out any more; if it comes back in a later import it returns with its old id. Ids are never
reused. Flags you leave out keep their previous values (name, licence, source, height). The previous
`collection.json` and sheet are kept as `collection.json.bak` and `sheet-<hash>.png.bak` (older backups
are removed only once a new import has succeeded). The importer prints the exact names; to undo,
rename **both**: `collection.json.bak` to `collection.json` and `sheet-<hash>.png.bak` to
`sheet-<hash>.png`. Running the same import twice changes nothing.

**Limits** (the app's): `--height` at most 128; at most 300 characters per collection, retired ones
included (split bigger sets into a second collection); each sheet at most 4096 × 4096 px (the importer
adds columns to fit, or refuses with a message).

**Migrating today's pack** (once, done by the Lead Developer with your OK): `python3
scripts/import-characters.py --migrate` copies `src/characters/pack/` (sheet and `characters.json`)
into the data folder as the collection `crew` ("IDOLVERSE Crew"), with ids `s01`–`s33` and names
unchanged, `autoAssign` on (it stays the collection handed out to people without a look) and a
placeholder licence note (pass `--licence "…"` to write your own). Running it again changes nothing;
it refuses to overwrite a `crew` folder that has since been changed. A dry run against the dev pack
(to a temporary folder) reports 33 characters, `s01`–`s33`, names and rectangles unchanged.

**Format 2** (`collection.json`, see `docs/specs/phase3-batch1.md`): `format`, `id`, `name`,
`provenance`, `licence`, `source`, `imported`, `autoAssign`, `legacyIds`, `height`, `sheet`, and
`characters: [{id, name, body, portrait, file?, sig, retired}]`. `file` (folder imports only) is the
source file name, used to recognise a redrawn character on re-import. Full ids are
`<collection>:<id>`; the migrated `crew` keeps bare ids (`legacyIds`).

**Specifications:** each figure is cropped to its own pixels (alpha above 128), scaled by area
averaging to `--height` px tall with edges kept crisp (each pixel solid or clear); portrait is a
square from the top of the figure, 32 px. One pose is enough; walk, sit and wave are derived.

## Life: breathing, blinking and emotes (batch 2 part A, D39, as built)

Spec: `docs/specs/phase3-batch2.md`. Part B (supplied poses and expressions from a collection's own
files) is deferred and not built. No saved-data change, no dependency, original art only.

### Frames (C-P5, derived part)

| Frame | Drawn figures (`personFrames`, `dogFrames` in `src/office/art.ts`) | Pack figures (`spriteFrames` in `registry.ts`) |
| --- | --- | --- |
| `${dir}-idle` (down, up, left, right) | Breath: rows above canvas row 14 (mid-body, under the shoulders, above the hands) drawn one pixel higher, row 14 doubled to close the gap, legs and feet untouched. Left is the mirrored right. | Same breath, split at 62% of the figure's height (below a chibi's head, well above the feet). `frameTop` is one pixel higher, as for a walking step. |
| `${dir}-blink` | Eyes closed: each eye becomes a 2 × 1 lid line in the face's colour darkened 42% (fur for dogs). `up-blink` is the same canvas as `up-0` (no eyes from behind). | None: a sheet's front view has no eyes-closed drawing. `world.ts` falls back to `${dir}-0`. |

All frames keep the size of `${dir}-0` and are bottom-centred, so hit boxes, name tags and bubbles
stay put. Breathing is a pixel stretch of the body, never a lift of the whole sprite.

### Schedule (`idleFrame(t, seed)`, `src/characters/expressions.ts`)

Pure and deterministic. Each walker (seed) has its own cycle of 4.4–5.6 s (50 ms steps) and its own
phase. In each cycle: one breath (`idle`, 0.8 s, starting 0–0.35 s in), then one blink (`blink`,
300 ms, starting 2–2.75 s in). So breaths come every 4–6 s, blinks every 3.65–6.35 s, a blink never
touches a breath, and different seeds drift out of step. At the quiet redraw (every 250 ms, or about
266.7 ms on a 60 Hz display) a breath shows for 3 or 4 ticks and a blink for 1 or 2, never 0.
`seedOf(id)` gives a walker's seed from their id (the FNV-1a `hash` exported from `looks.ts`).
In `spriteFrames`, down, up and right share one canvas per frame (`-0`, `-1`, `-2`, `-idle`). Reduce Motion: the caller shows `-0` only.

### Emotes (C-P6, part A)

| Emote | When (`emoteFor(prev, next, idleFor)`) | Art (`emoteSprite`, outlined, cached per theme) |
| --- | --- | --- |
| `note` | `starting`, `idle` or `done` → `working` (D40: a replied agent stays `done` until it works again); not from `needs_you` or `waiting` | Eighth note ♪, 7 × 7, `chairHi` with a white glint |
| `sparkle` | `working` → `done` | Four-point star, 7 × 7, `lampShade[0]` lightened, white centre |
| `zzz` | `idle` → `idle` or `done` → `done` with `idleFor ≥ ZZZ_AFTER_MS` (10 min). `idleFor` is the resting stretch's length: `resting(a)` is `idle`, or `done` and read (no ✓) (D40). Caller fires it once per stretch | Small z over a big Z, 8 × 8, `keys` (small z a shade darker) |
| `heart` | Fired by the caller (finishing a show at the arch), not by `emoteFor` | Heart, 7 × 6, `chair` with a white glint |

- Never on a first sighting (`prev` undefined: app start, character reload) and never when the new
  state is `needs_you` or `waiting`.
- `emotePhase(age, calm)` over `EMOTE_MS` (2 s): half size for the first 250 ms (one quiet tick),
  full size to 1.5 s, then alpha falls linearly to 0 by 2 s; `null` from 2 s. Calm (Reduce Motion):
  full size throughout, the same fade.
- Wiring (state per person, placement upper right of the head, Reduce Motion, Summer) is Agent 03's
  in `world.ts`; placement and contrast are Agent 01's review.

Tests: `src/characters/expressions.test.ts` (schedule, emote rules, pop; and the frames themselves on
a small fake canvas: feet unchanged, head one pixel higher, blink touching only the eye row, pack
`frameTop`, with an original generated fixture, never the real pack).

## Decorations (batch 3A, D42/D43, art as built)

Spec: `docs/specs/phase3-batch3.md` (3A). Art in `src/campus/decor-art.ts` (Agent 02); spots,
picker and drawing in the world are Agent 03's (`src/campus/decor.ts`, `world.ts`). Original art
only, drawn in code in `P`, outlined like every prop; no PNGs, no saved-data change from the art.

**Size.** Every sprite fits one decoration spot's 1 × 1 footprint: 16 art px wide, at most 32 tall,
plus the one-pixel outline (so at most 18 × 34), bottom-aligned like a prop; `up` is its height
above the tile (`img.height − 17`). Still art: nothing animates, so the quiet 4/s redraw is enough.

**Original items** (`decorSprite(id)`, ids from `src/game/extras.json`, cached per theme like
`propSprite`, `null` for an unknown id):

| Id | Set | Look |
| --- | --- | --- |
| `star-lantern` | starter | Paper lantern in the theme's lamp colour with a star cut out, on a slim post |
| `plush-pile` | starter | A sleepy cloud behind a heart (accent) and a ball plush, eyes closed, blush |
| `flower-planter` | starter | Raised square planter on feet, slatted, with four tall round blooms |
| `balloon-bunch` | starter | Heart, ball and star balloons on strings tied to a small weight |
| `lightstick-vase` | starter | Vase with an accent band holding heart, star and round lightsticks |
| `cloud-lamp` | starter | Floor lamp with a cloud for a shade, lit underneath, a pull cord |
| `mirror-ball` | earned | Faceted mirror ball, lit top left, an accent reflection, on a stand |
| `gold-record` | earned | Framed gold record (label in the accent) and gold name plate, on an easel |
| `fountain` | earned | Stone birdbath fountain with a star on top and a curtain of water |
| `tour-banner` | earned | Swallow-tailed banner between gold-tipped poles: a globe and four gold stars |

**Any character** (always free, D38; cut in memory only from art the app already loaded):

- `posterSprite(portrait)`: the portrait in an accent frame with a pale mat and a gold star sticker,
  on a pole stand (16 × 30 art). The portrait is shrunk by a whole factor to fit 12 × 13.
- `plushSprite(body)`: the standing frame halved (a larger whole factor only if it wouldn't fit) on
  a buttoned cushion with a gold tag.
- The shrink trims the empty margin, then each k × k block is one pixel if at least half filled, in
  its most common colour (the darker on a tie, so eyes survive). A canvas that can't be read falls
  back to plain nearest-neighbour scaling. Both are cached per (source canvas, theme) in a
  `WeakMap`: drawing one is a single `drawImage`.
- Standees stay `world.ts`'s `standee()` (Agent 03).

**Status colours.** Every colour is picked through `safe(...)`: the first candidate at least ΔE 16
(CIE76) from needs-you red, working blue, done green, the needs-you tag and the usage amber, with a
fixed safe colour last; shades go through `tone()`, which does the same. Gold is a lemony
`#f2cf3e` (the trophies' `#e8c25a` is 12.6 from the amber). The test's `statusSafe` holds every
pixel of every item, poster and plush frame to ΔE ≥ 15 on all five themes.

Tests: `src/campus/decor-art.test.ts` (fake canvas, generated fixtures, never the real pack): every
catalogue item has a sprite on every theme; size limits; `statusSafe`; caching (same object twice,
new per theme and per source); the shrink's block rule; the poster keeps the portrait's colours.

**For review (Agent 01, Product Owner):** water in the pale themes (DREAM, SUMMER) is close to the
basin's stone; how imported figures look as plushies after the 2:1 shrink (only the Product Owner
can judge that, in the preview).

**Seasonal items (batch 3B, D44).** Same size rules, same `safe()` colours, same tests (the
per-theme test walks every `decoration` in the catalogue, so these are covered automatically):

| Id | Event | Look |
| --- | --- | --- |
| `trophy-display` | Year-End Awards | Gold cup with a star on top and an accent ribbon, on a stone pedestal with a plaque |
| `gold-garland` | Year-End Awards | A little arch on a plinth wound with evergreen, gold baubles, a gold star at the top |
| `letter-board` | Fan Love Week | Cork board on an easel, pinned with letters sealed with hearts and a note |
| `heart-lightstick` | Fan Love Week | A big heart lightstick, lit, standing in a holder |
| `festival-lantern` | Campus Festival | Wooden stand with two round paper lanterns (accent, lamp colour) on gold tassels |
| `stall-sign` | Campus Festival | A-frame board under an accent-and-white awning, a cup and a bun chalked on it |
| `pumpkin-lantern` | Costume Party | Carved pumpkin lit warm inside, on a wooden crate (orange held clear of the needs-you red and the amber) |
| `costume-rack` | Costume Party | Rolling rail: an accent cape, a sparkly dress, a striped top, a top hat on the rail |

## Seasons and weather (batch 3B, D42–D44, art as built)

Spec: `docs/specs/phase3-batch3.md` (3B). Art in `src/campus/season-art.ts` and
`src/campus/weather-art.ts` (Agent 02); the calendar, settings and wiring are Agent 03's
(`src/campus/season.ts`, `src/office/weather.ts`, `src/office/art.ts`, `world.ts`). Original art,
drawn in code in `P`, every colour through `safe()`; deterministic (hashes, never `Math.random`).
Summer's dream house never wears any of it (every function draws nothing / returns null there).

Types (exported from `season-art.ts`): `Season`, `EventId`, `Weather`, `Scene { season, event }`.

**Ground, `seasonFloor(g, layout, scene)`**, baked onto the floor layer once per scene (zero cost per
frame), campus only, paint only (tiles and walking untouched):

| | Spring | Summer | Autumn | Winter | Year-End Awards (any season) |
| --- | --- | --- | --- | --- | --- |
| Lawn | petal flecks, a few blooms | as today | 10% warm cast (D45), leaf litter | drifts over about half (value noise, dithered edges, a shadow line), a ridge along each path | |
| Paths | petals at the edges | | a few leaves at the edges | swept clear | carpet (below) |
| Deck | a few petals | | a few leaves | dusted only where it meets a wall or the hedge | banner on the stage |
| Hedge | small blooms | | warm leaves | snow cap | fairy lights every 6 px |
| Flower beds, wildflower patches | fuller blooms | | warm blooms (beds) | snow mounds with evergreen sprigs | a bow on each bed's corners |

- **Carpet**: two tiles wide, from the top of the main path to the lobby's front door (found from the
  layout: `lobbyApproach(l)`), gold rope on gold posts either side, in each theme's accent (D45):
  Pink Venom and Dream their chair colour deepened (raspberry, dusty mauve), Euphoria rose gold
  `#c48d7e`, Midnight violet `#7a5cf0`. Never red, so it can't read as needs-you.
- **Banner**: "AWARDS" on an accent cloth, gold hems and stars (`stageBanner(scene)`, 48 × 17), baked
  along the back edge of the stage, so performers stand in front of it. The 3×5 font has no W; the
  banner draws its own.
- Snow is `mix(white, skyHi, 8%)`; MIDNIGHT's is moonlit periwinkle, never mixed toward the black sky
  (D45): snow `#dce3f7`, edge `#c3c8ea`, shadow `#9a98d0`. Autumn colours are
  each theme's greens mixed half way to a warm triad; fairy lights are warm white and the theme's lamp
  and accent (MIDNIGHT: white and violet).

**Props, `seasonProp(kind, scene)`**: a variant the same size, anchor and `up` as the plain sprite,
built from it (from `CAMPUS_ART` and `outlined`, not `propSprite`, which calls this), cached per
theme and scene; `null` keeps the plain one. Lamp posts: a ribbon bow (spring), a snow-capped
finial and head (winter), a wreath under the head and fairy lights wound down the post (Awards).
Garden trees and bushes: blossom (spring), autumn colours, snow caps (winter). Flower boxes,
parasol tables and the photo arch: snow caps in winter. Additions past the silhouette get the
usual one-pixel outline.

**Weather, `drawWeather(g, kind, rects, px, step, density, calm)`**: over the visible outdoor rects
(device px), clipped to them, at `px` device px per art px, `step` advancing 4 times a second.
Particles live in a 96 × 96 art-px pattern tile laid from the screen's top left, so positions are a
pure function of (particle, step) and the fall loops every 192 steps without a seam. Density is per
art pixel of outdoors (a smaller view draws fewer); caps: Gentle 60, Full 150, halved when `calm`,
which is also a single still frame. No extra halving at the whole-campus zoom (D45). The cap is
shared out between the outdoor rects by area before drawing, so a lower region (the terrace) always
gets its share. At the whole-campus zoom (an art pixel under 1.5 device px) near flakes, petals and
leaves are at least 2 device px. No per-frame allocation. Returns how many it drew.

| Kind | Look |
| --- | --- |
| snow | far 1 px flakes (2 px a step), near 2 px flakes (4 px a step, 1 px sway); on pale ground a one-art-px shade under each near flake at 0.5 alpha: Dream `#b9a9d6`, Euphoria `#d9b8a8`, Pink Venom `#c9c5cf` |
| rain | soft 1-px streaks 5 art px long, leaning, never dots; Dream and Euphoria in the sky's own colour at 0.38 (Euphoria's sky is 12.3 from working blue, so a safe darker stand-in), elsewhere the sky lifted toward white at 0.3 |
| petals, leaves | 2–3 px petals in the theme's blossom; leaves in the autumn colours, slower |
| cloudy | one very light shade (8%) over each rect, nothing else |
| sun | still, stepped light shafts, 0.09 wide / 0.12 core on Dream and Euphoria, 0.07 / 0.09 elsewhere; MIDNIGHT: 8–12 fireflies twinkling on a 4-step cycle (all lit when calm) |
| clear | nothing; on MIDNIGHT and PINK VENOM a shooting star crossing in 4 steps about every 90 s (none when calm) |

Tests: `src/campus/season-art.test.ts` (every season × event × theme draws, deterministically, in safe
colours; summer's dream house and the office never dressed; winter covers 35–65% of the lawn and
leaves paths clear; the carpet's run, colour and rope; prop variants' size, anchor and new colours;
caching; the banner) and `src/campus/weather-art.test.ts` (inside the rects and under the caps at
every scale, step and setting; safe colours on all five themes; deterministic; loops; calm still and
half; scales with area; rain streaks; cloudy, clear, sun). Each test file carries its own small fake
canvas and `statusSafe`; a shared helper would need its own owner.

**For review (Agent 01, Product Owner):** after the D45 fixes, Dream's sun shafts and Euphoria's
rain are still faint at the whole-campus zoom in the contact sheets; pending a design check in the
app before going stronger. The other events (Fan Love Week, Campus Festival, Costume Party)
dress the ground with nothing yet, only their items.

## Open questions for the Product Owner

- Which official SKZOO and BT21 assets, under what licence, and confirmation they stay local.
- Character names: keep "Idol 01–33" or rename (and how).
- Collections, wardrobe (accessory overlays), companions: scope and order.

## Naming and organisation standards

- Collections: a folder per collection under `src/characters/pack/` (planned), each with its
  `characters.json`. Ids: lowercase, collection prefix (`crew-01`); the current pack's `s01`… are kept
  for compatibility.
- Campus sprites: kebab-case kinds in `CAMPUS_ART` (`dessert-case`, `photo-arch`); floor drawings in
  `campusFloor`.

## Phase 3 proposal (first batch approved, D38)

Agent 02, 2026-12-16, under D37 (proposals first). **C-P1 to C-P4 were approved as the first batch
(D38, `docs/specs/phase3-batch1.md`) and are in progress; where that spec differs from this proposal,
the spec wins.** C-P5 and C-P6 part A are built (batch 2, D39, above); their part B and C-P7 to C-P10 are not built or approved. It covers
the roadmap's Phase 3 scope: collections (original vs imported, labelled), the three roles, wardrobe,
richer animation and expressions, character names, and local support for the Product Owner's
official SKZOO and BT21 assets (D21, D23). It builds on what exists (above) and lines up with Agent
05's P4 and P5 in `GAME-MECHANICS.md` (photo arch, collection shelf), which reward with original
accessories, companions and decorations: Phase 3 builds the systems; P5, if approved, only decides
which extra original items are earned.

### Ground rules for every workstream

- **Existing looks are kept.** The current pack (`src/characters/pack/characters.json`, ids
  `s01`…`s33`) keeps loading exactly as it is, and every saved `looks` value keeps meaning what it
  means now. No workstream rewrites `looks`.
- **Saved data is only added to** (`Persisted` fields with `#[serde(default)]`; an older build
  ignores them). Workstreams that add a field are marked **[saved data]**. Workstreams that change
  something the user sees today are marked **[changes behaviour]**.
- **Imported art stays in `src/characters/pack/`** (git-ignored), is never embedded in code, never
  committed, and is never described by the team. Anything the team draws is original, drawn in code
  in the theme palette `P` with the one-pixel outline, and is no lookalike of SKZOO, BT21 or any
  brand.
- **Overlays, not edits.** The team never repaints imported characters; accessories, emotes and
  companions are drawn on top of or beside them.
- **Summer's dream house** stays all golden retrievers; Phase 3 additions are hidden there unless the
  Product Owner decides otherwise (decision 6).
- **Cosmetic only** (D25); Reduce Motion stills every new animation; nothing competes with the
  status colours (Agent 01 reviews anything drawn near heads).
- Agents do not walk (D13): companions of agents stay at their desk.

### Workstreams

#### C-P1. Collections and provenance labels (in progress, D38)

- **User sees:** the Character Gallery (C) grouped by collection, each with a badge **Original** or
  **Imported · on this Mac**, its character count, and (imported) its licence note in a small info
  line. "Drawn" (today's figures) sits in an **IDOLVERSE Originals** collection. With one pack the
  gallery looks almost as today, plus the badge.
- **How it works:** `registry.ts` loads every `src/characters/pack/*/characters.json` (format 2,
  below) plus the legacy `pack/characters.json` (read as before: collection id `crew`, provenance
  `imported`, ids unchanged). `Character` gains `collection` (id), and a `Collection` list with
  `{ id, name, provenance, licence, source, handOut, order }`. Ids are unique across collections:
  new packs use `<collection>/<nn>` (e.g. `skzoo/01`); the legacy `s01`… stay. The hand-out pool
  (`handOut`, `helperCharacter`) takes only collections with `handOut: true` (legacy pack: true; new
  imports: false unless chosen, decision 1), so adding a pack does not reshuffle helpers.
- **Art:** none.
- **Files:** `src/characters/registry.ts`, `src/characters/looks.ts` (pool), `src/ui/CharacterGallery.tsx`
  and `src/characters/characters.css` (Agent 03), new `src/characters/registry.test.ts` and
  `looks.test.ts` additions (Agent 06).
- **Effort:** M. **[changes behaviour]**: gallery layout. No saved data.
- **Risks:** id collisions (mitigated by prefixes, and the registry skips a duplicate id with a
  console warning); many packs make the eager glob bundle bigger (images stay URLs; fine at this
  scale).
- **Depends on:** nothing. C-P2 produces the new format.

#### C-P2. Importer v2: several local packs (in progress, D38: importer built and tested)

- **User sees:** one command per collection; each lands in its own folder and appears in the gallery
  after a rebuild. Re-importing a collection keeps its ids, so nobody's look changes.
- **How it works:** see "Importer spec" below.
- **Art:** none (the Product Owner's own files).
- **Files:** `scripts/import-characters.py`; docs. Pillow and NumPy as today (no new dependency).
- **Effort:** M.
- **Risks:** official assets may be large illustrations rather than pixel sprites; shrinking them to
  40 px may lose detail (the importer already thresholds alpha for crisp edges; the Product Owner
  judges the result, the team does not view it). Assets without a transparent background are refused
  with a clear message.
- **Depends on:** C-P1 to show the result.

#### C-P3. Local-only safeguards for official SKZOO and BT21 assets (in progress, D38)

- **User sees:** nothing new beyond the Imported badge and licence line; the assurance that these
  collections can't leave the Mac through the repo.
- **How it works:** (1) the importer refuses to write anywhere `git check-ignore` doesn't report as
  ignored (read-only git call), and refuses symlinks out of `pack/`; (2) a test asserts `.gitignore`
  still lists `src/characters/pack/` and that no tracked file lives under it (`git ls-files`); (3) the
  Lead Developer's release checklist (Phase 6) builds without packs, since a local `.app` bundles them.
  Optionally Agent 07 adds a pack check to `.claude/hooks/team-guard.py` (not my file).
- **Art:** none.
- **Files:** `scripts/import-characters.py`, a new test (Agent 06), release notes in
  `FEATURE-ROADMAP.md` (Lead Developer).
- **Effort:** S.
- **Risks:** a pack copied by hand outside `pack/` bypasses the importer; the test catches tracked
  files, not untracked ones elsewhere.
- **Depends on:** C-P2.

#### C-P4. Character names (in progress, D38)

- **User sees:** each character's name in the gallery; a small "Rename" on the selected card. Names
  show on name tags only where a person's own name isn't shown (gallery, standees, companions).
- **How it works:** default names come from the pack (`Idol 01`… for the legacy pack; file names for
  folder imports). Renames are saved as `characterNames: { [characterId]: string }` in `office.json`
  so they survive re-imports and never touch the pack. New command `set_character_name` (empty name
  removes the override).
- **Art:** none.
- **Files:** `registry.ts` (name lookup), `CharacterGallery.tsx`, `src/api.ts`,
  `src-tauri/src/office.rs` + `lib.rs` (Agent 04).
- **Effort:** S. **[saved data]** new field `characterNames`.
- **Risks:** none significant; names are the Product Owner's own text, stored locally.
- **Depends on:** C-P1.

#### C-P5. Richer animation states

- **User sees:** characters that breathe (a one-pixel rise every few seconds when standing), blink if
  the pack supplies an eyes-closed frame, a real wave when a wave pose exists, and side and back views
  when supplied. Without extra poses, pack characters behave as today.
- **How it works:** `spriteFrames` uses a pose from `poses` (C-P2) when present, otherwise derives it
  as now. A new `idle-0/1` frame pair replaces the static `${dir}-0` for standing people (Walker in
  `world.ts`). Drawn figures (`art.ts`) get the same idle bob. Under Reduce Motion: `idle-0` only.
- **Art:** original: idle variants for drawn figures (code). From packs: optional `walk-1`, `walk-2`,
  `side`, `back`, `sit`, `wave`, `blink` if the Product Owner's files include them.
- **Files:** `registry.ts`, `src/office/art.ts` (coordinate), `src/office/world.ts` (Agent 03, small:
  `Walker.image`).
- **Effort:** M. **[changes behaviour]**: standing people now move slightly; supplied poses replace
  derived ones.
- **Risks:** pose frames of different widths shift hit boxes and speech-bubble anchors (`frameTop`
  already per frame; frames are bottom-centred to keep feet still); a busy campus feeling restless
  (the bob is slow, staggered by `t`, and Agent 01 reviews).
- **Depends on:** C-P2 for supplied poses; the derived part can go first.

#### C-P6. Expressions and emotes

- **User sees:** a tiny pixel emote above a head now and then, matched to what is true: a sparkle
  when an agent finishes, a "…" while working, "!" is **not** used (needs-you already has its status
  light and must stay the strongest signal). If a pack supplies expression frames (`happy`,
  `focused`, `sleepy`, `surprised`), the face changes instead of, or with, the emote.
- **How it works:** a pure function maps a person's state to an expression (`done`→happy,
  `working`→focused, idle long→sleepy); `framesFor` picks the expression frame set if supplied;
  emotes are 7–9 px original sprites drawn over the frame for ~2 s on a state change, never looping.
  Under Reduce Motion the emote shows still and fades without movement.
- **Art:** original: about six emotes (sparkle, note, heart, "…", zzz, sweat drop) in `P`. From
  packs: optional expression frames.
- **Files:** new `src/characters/expressions.ts` (pure, tested), `registry.ts`,
  `src/campus/art.ts` (emote sprites), `world.ts` (Agent 03, draw call).
- **Effort:** M. **[changes behaviour]**: new marks near heads.
- **Risks:** competing with status lights and speech bubbles (Agent 01 sets placement and contrast);
  must never imply a state that isn't true (driven only by the existing status).
- **Depends on:** C-P5 for pack expression frames; emotes can ship alone.

#### C-P7. Wardrobe (accessory overlays)

- **User sees:** a **Wardrobe** tab in the gallery: pick up to one item per slot for the selected
  person (head, face, held). Items show everywhere that person is drawn: campus, sitting, standees,
  portraits.
- **How it works:** accessories are original pixel overlays drawn in code (`src/characters/wardrobe.ts`)
  per slot, each with a front and (for drawn figures) back variant. Each character gets anchors: for
  pack characters, derived from alpha at load (top of head, head width from the widest row in the top
  45 %), overridable in `characters.json` (`anchors`); for drawn figures, fixed anchors on the 18 × 26
  frame. Items scale to the head width in whole pixels (two sizes per item: drawn 18 px figures, pack
  40 px figures). Overlays are composited into the cached frames; the cache key adds the outfit.
  Saved as `wardrobe: { [personKey]: string[] }` (person keys as in `looks`).
- **Art:** original only: a starter set of 6 (headphones, star clip, bucket hat, mic headset, round
  glasses, lightstick (held)), designed generic, no brand motifs.
- **Files:** new `wardrobe.ts`, `looks.ts` (`framesFor`, `portraitFor` take the outfit), `registry.ts`
  (anchors), `CharacterGallery.tsx` (Agent 03), `api.ts`, `office.rs`/`lib.rs` (Agent 04), tests.
- **Effort:** L. **[saved data]** new field `wardrobe`.
- **Risks:** anchors guessed wrong on unusual silhouettes (override per character; the Product Owner
  checks, since the team can't view the pack); chibi heads vary widely; frame cache growth (one
  entry per person and outfit, pruned like `helperFrames`). Overlap with `game.wardrobe` in
  `GAME-MECHANICS.md` P5: one store only (decision 4).
- **Depends on:** C-P1. C-P5 if poses are supplied (anchors per pose).

#### C-P8. Companions

- **User sees:** a small companion (about 16–20 px) trailing a tile behind your avatar as you walk,
  and sitting beside an agent's desk for agents. Pick one in a **Companion** tab: an original
  creature, or any character from any collection shown small.
- **How it works:** a companion is a second `Walker` that follows a breadcrumb of the player's
  positions (no nav-grid blocking, no collision); for agents it stands at a fixed offset from the
  desk. Pack characters as companions use a `mini` cut made by the importer from the source at import
  time (sharper than shrinking the 40 px sprite in the app); the legacy pack gets minis on its next
  re-import, until then it's offered at full size or not at all (decision 5). Saved as
  `companions: { [personKey]: string }`.
- **Art:** original: three starter companions (star sprite, cloud puff, cassette bot, per Agent 05's
  list) with walk and idle frames. From packs: `mini` cuts.
- **Files:** new `src/characters/companions.ts` + art in `src/campus/art.ts`, `world.ts` (Agent 03),
  importer (`mini`), gallery, `api.ts`, backend (Agent 04).
- **Effort:** L. **[saved data]** new field `companions`.
- **Risks:** clutter around busy desks (one companion per person, placed in the helper gaps'
  unused side, never over status lights); performance with many agents (companions are cheap
  sprites; drawn in the same y-sort list).
- **Depends on:** C-P1, C-P2 (`mini`).

#### C-P9. Characters as campus decoration

- **User sees:** the fan corner's standees and new fixed spots (café, lounge, lobby, terrace) that can
  each hold a **standee**, **plush** or **poster** of any character, chosen from a short menu (E at
  the spot, or in the gallery). Defaults: the two existing café standees keep showing you and the
  chief of staff.
- **How it works:** `decor: { [slotId]: { kind, character } }`; slots are fixed in
  `src/campus/layout.ts` (no free placement), so `layout.test.ts` reachability holds. Standee reuses
  today's drawing; plush is the `mini` on a cushion; poster is the portrait in a frame on a wall.
- **Art:** original: plush cushion, poster frame, slot markers in `P`. From packs: existing body,
  portrait and `mini`.
- **Files:** `src/campus/layout.ts` (slots; campus owner), `src/campus/art.ts`, `world.ts`
  (Agent 03), backend (Agent 04), gallery or a small picker.
- **Effort:** M. **[saved data]** new field `decor` (or `game.decor`, decision 4).
  **[changes behaviour]** only if the Product Owner changes the café defaults.
- **Risks:** crowding the calm campus (cap: a handful of slots per area, Agent 01 picks them); overlap
  with P5 decorations (same slots).
- **Depends on:** C-P1; C-P8's `mini` for plush.

#### C-P10. An original IDOLVERSE collection

- **User sees:** a set of original chibi trainees (6 to start) next to "Drawn" in IDOLVERSE Originals,
  so the public repo and a Mac with no pack still have characters to wear, collect and use as
  companions or decorations.
- **How it works:** drawn in code (`src/characters/original.ts`), 40 px tall to sit with pack
  characters, every frame the app uses (four directions, walk, sit, wave, idle, blink, two
  expressions), in `P`; committed. Registered as a collection with provenance `original`.
- **Art:** original only; a fresh, generic design brief (hairstyles, uniforms in the campus pastels),
  no likeness of any real person or brand.
- **Files:** new `original.ts`, `registry.ts`.
- **Effort:** L.
- **Risks:** style mismatch with the user's pack, which the team doesn't view (the Product Owner judges
  side by side in the preview).
- **Depends on:** C-P1, C-P5 (frame set).

### Importer spec (C-P2, C-P3), as proposed

Superseded where they differ by the approved spec (D38) and "Importing a collection" above:
collections live in the app's data folder (not `src/characters/pack/`), the manifest is
`collection.json` with flat fields, ids are numbered with a pixel signature (not file-name slugs),
and poses, expressions, `mini` and anchors are not part of batch 1.

```
python3 scripts/import-characters.py <sheet.png | folder> --collection <id>
    [--name "Display name"] [--provenance imported|original] [--licence "…"] [--source "…"]
    [--hand-out] [--height 40] [--mini 18]
```

- **One folder per collection:** output to `src/characters/pack/<collection-id>/` (`sheet.png`,
  `characters.json`). `<collection-id>` is lowercase `a-z0-9-`. The legacy `pack/characters.json` and
  `pack/sheet.png` are never moved or rewritten (ids `s01`… stay valid). Without `--collection` the
  script refuses and explains, so a second run can't overwrite the first pack.
- **Inputs:** a sprite sheet (today's cutting, unchanged) or a folder of one PNG per character
  (simpler for official assets). In a folder, `<name>.png` is the standing front pose (required);
  optional extras by suffix:
  - poses: `<name>.walk-1.png`, `.walk-2.png`, `.side.png`, `.back.png`, `.sit.png`, `.wave.png`,
    `.blink.png`;
  - expressions: `<name>.happy.png`, `.focused.png`, `.sleepy.png`, `.surprised.png`;
  - all are scaled with the same factor as the standing pose so they line up at the feet.
  An optional `collection.json` in the folder gives the same fields as the flags (flags win).
- **Provenance and licence:** `provenance` defaults to `imported`. For imported collections
  `--licence` is required (free text the Product Owner writes, e.g. where the official assets came
  from and the terms; the team doesn't judge it), recorded with `source` and `importedAt`, and shown
  in the gallery. `original` is for art the team or the Product Owner made themselves.
- **Stable ids:** ids are `<collection-id>/<nn>` for sheets (by position) and
  `<collection-id>/<file-stem-slug>` for folders. On re-import the script reads the existing
  `characters.json` and keeps ids and names for matching files; it reports added and missing
  characters (a missing one leaves anyone wearing it drawn, as today when a pack is removed).
- **Format 2 `characters.json`:**

  ```json
  {
    "format": 2,
    "collection": { "id": "c1", "name": "…", "provenance": "imported", "licence": "…",
                    "source": "…", "importedAt": "2026-12-16", "handOut": false },
    "height": 40,
    "characters": [
      { "id": "c1/01", "name": "…", "file": "…",
        "body": [0, 0, 24, 40], "portrait": [0, 40, 32, 32], "mini": [0, 72, 11, 18],
        "poses": { "wave": [24, 0, 26, 40] },
        "expressions": { "happy": [50, 0, 24, 40] },
        "anchors": { "head": [3, 0, 18] } }
    ]
  }
  ```

  `poses`, `expressions` and `anchors` are optional; the registry derives what's missing, as now.
- **Never committed:** writes only under a path `git check-ignore` reports ignored; refuses symlinks;
  never prints image data; the gitignore test (C-P3) guards the folder. The script stays
  dependency-free beyond Pillow and NumPy.

### Recommended order

1. **First batch (foundation, no new art, no change to existing looks):** C-P1 collections and labels,
   C-P2 importer v2, C-P3 safeguards, C-P4 names. After it, the Product Owner can import the official
   SKZOO and BT21 assets as their own labelled, local collections.
2. **Second batch (life):** C-P5 animation states, C-P6 emotes and expressions.
3. **Third batch (customisation):** C-P7 wardrobe, C-P8 companions. These unblock Agent 05's P5.
4. **Fourth batch:** C-P9 decorations, C-P10 original collection.

Each batch comes back for approval with a short spec, as in Phase 2.

### Decisions only the Product Owner can make

1. **Who gets new collections automatically.** (a) Only the existing pack is handed out to new people
   and helpers; other collections are chosen by hand. (b) All collections. (c) A per-collection
   switch in the gallery. *Recommend (a) now, (c) later*: nothing reshuffles when a pack arrives.
2. **Character names.** (a) Keep "Idol 01–33". (b) Rename in the gallery, saved in `office.json`
   (new field). (c) Names from file names at import only. *Recommend (b) with (c) as the default for
   folder imports.*
3. **Licence note.** (a) Required for every imported collection. (b) Optional. *Recommend (a)*: one
   line, written by you, shown in the gallery.
4. **Where wardrobe, companions and decorations live, and whether they're free.** (a) Top-level saved
   fields; a starter set is free; P5 (if approved) only adds more earned items via `game.unlocked`.
   (b) Everything under `game.*`, earned only. *Recommend (a)*: they work with the game Off and the
   user's characters are never locked (GAME-MECHANICS principle 8).
5. **Companions from your packs.** (a) Any pack character can be a companion (small `mini` cut,
   needs a re-import). (b) Original companions only. *Recommend (a)*, matching "every character in
   three roles".
6. **Summer's dream house.** (a) Hide accessories, companions and emotes there, as looks are hidden.
   (b) Show companions and emotes only. *Recommend (a)*.
7. **Who can wear accessories and have companions.** (a) You only. (b) Everyone, set by you (agents'
   companions stay at their desk). *Recommend (b)* (same as Agent 05's question 6; one answer serves
   both).
8. **The original collection (C-P10)**: now (in batch 2) or after customisation (batch 4).
   *Recommend batch 4*, unless the public repo's no-pack experience matters sooner.
