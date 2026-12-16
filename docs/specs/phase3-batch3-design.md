# Phase 3, batch 3: decorations, seasons and weather (design proposal, D41)

Agent 01 (Creative Director & UI/UX), 2026-12-16. **A proposal, not a spec: nothing here is
approved.** Agent 02 proposes the art and Agent 05 the mechanics (what is earned, how) in parallel;
where this document assumes something of theirs it says so, and their item lists and conditions win.
Saved-data names follow `docs/specs/phase3-architect-plan.md` §2.4 (`wardrobe.decor`, slot id → item
id) and D38 ("game decides what's available, wardrobe records what's placed").

Looked at: `src/campus/layout.ts`, `src/ui/{CharacterGallery,AgencyBook,SettingsDialog}.tsx`,
`src/office/Office.tsx` (the E prompt), and the browser preview at fit zoom (1440 × 900) in all five
themes (`pink-venom`, `dream`, `euphoria`, `midnight`, `summer`). Screenshots:
`/private/tmp/claude-501/s/496534639493/scratchpad/b3/*-fit.png`.

## 1. Decorations

### 1.1 Where they go: ten fixed slots

A slot is a fixed spot in `layout.ts`, campus themes only. Two sizes:

- **Small** (1 × 1 tile footprint, art up to 2 tiles tall): indoors or out. Character standees and
  small original pieces (lantern, plush pile, potted star, poster stand).
- **Large** (2 × 2 footprint): outdoors only. Fountain, flower arch, snow globe display, big planter.

| # | Slot id | Where | Size | Why there |
| --- | --- | --- | --- | --- |
| 1 | `exec-corner` | Executive office, the free corner by the bookcase | small | Your own room; you start here (D14) |
| 2 | `lobby-waiting` | Lobby, the visitors' waiting area, beside the sofa | small | Seen on every trip through the lobby |
| 3 | `lobby-fame` | Lobby, hall of fame, at the end of the trophy cases | small | Displays belong with trophies |
| 4 | `cafe-fans` | Café fan corner, beside the two existing standees | small | Already the café's display corner |
| 5 | `cafe-window` | Café, the wall between the tables and the side door | small | |
| 6 | `lounge-games` | Artist Lounge, karaoke & games space | small | |
| 7 | `lawn-west` | Lawn left of the café | large | Open lawn, off every path |
| 8 | `lawn-east` | Lawn right of the Artist Lounge | large | Mirrors 7 |
| 9 | `deck-west` | Dreamscape, between the west flower beds and the parasol tables | large | Terrace has the most room |
| 10 | `deck-east` | Dreamscape, the east mirror of 9 | large | |

Ten, under Agent 07's budget of 12, leaving two for later (e.g. the department buildings' entrance
halls). Exact tiles are for Agent 02 (art) and Agent 03 (layout), under these rules, each one a
`layout.test.ts` check for every campus size and department mix:

- Never on or within one tile of: a door or the tile in front of it, a path, a desk or chair, a
  seated, hiring, waving or helper spot, a **+ New studio** plot, Raggy's counter and its approach,
  the stage and other tour stops, a staff member's spot, the activity wall's front (nothing taller
  than one tile in its rows), a sign or room plate.
- **A slot's E zone never overlaps another E target** (person, stop, trophy cases, plot). If two
  ever meet, people win, then everything else, then decorations.
- Slots don't block (like the architect plan): nav and reachability are unchanged. Placed where no
  one needs to walk, so nobody visibly walks through a fountain.
- The two existing fan-corner standees (you and the chief of staff) stay exactly as they are; they
  are not slots.
- **Summer (dream house)**: no slots; placements are kept and come back on a campus theme. (PO
  decision 7.)

### 1.2 What may stand in a slot

- **Character standees**: any character from any collection, always available (D38: characters are
  never locked), the standee art generalised from today's `standee` (architect plan §4). Collections
  with `modify: false` show the sprite as supplied on a plain base.
- **Original decorations** (Agent 02's art, Agent 05's list): a starter set, always available, and
  earned extras, each with one condition in plain words.
- **One of each item at a time.** Choosing an item already placed elsewhere moves it, and the card
  says so first ("In the café fan corner · moves here"). Standees count per character. This keeps
  the campus from filling with copies. (PO decision 4.)
- Every slot starts **empty**, so the campus looks exactly as it does today until you decorate.

### 1.3 How you place, swap and remove: recommendation

Two ways in, one picker, plus the Book as the catalogue:

| Way in | When it's best |
| --- | --- |
| **A. On campus: walk to a spot, press E** | Placing by eye, the playful way |
| **B. Characters gallery → Places** | From anywhere, by keyboard, without walking; also in Summer |
| Agency Book → Collection (catalogue only) | Seeing every item and how to earn it; "Open everything" |

Not recommended: placing only from the Book (the Book is hidden when the game is Off, but placed
decorations and the starter set must keep working then, D38), or a separate "decorate mode" that
shows every empty slot at once (a second state for the whole world, and dotted boxes everywhere at
fit).

**A. On campus.** Empty slots are invisible during normal play. When you walk within two tiles of
one, a faint dotted tile outline appears on it (the **+ New studio** plot's dotted style, palette
colour, no fill) and the existing prompt reads:

- empty slot: `E  Decorate this spot`
- filled slot: `E  Change the star lantern` (the item's name)

**B. In the gallery.** The gallery's people list ("Pick someone, then who they look like") gets a
second group under the agency staff, headed **Places**: the ten slots by plain name ("Café · fan
corner"), each row with a 24 px thumbnail of what stands there or a dotted square and "Empty".
Selecting a place swaps the right-hand grid to the picker below. Same pattern as people: pick a
place, then what stands there.

**The picker** (in the gallery's right pane, or as its own dialog from E, title the place's name):

1. **Nothing here**: first card, a dotted square. Choosing it removes the decoration.
2. **Decorations**: original items that fit this slot's size. Available first, then not yet earned.
3. **Standees**: one card, "A character…", which opens the gallery's existing character grid
   (grouped by collection, with provenance chips) to pick from; the chosen standee shows its
   character's portrait.

Choosing a card places it at once and saves, like choosing a look; the picker stays open to try
others. Current choice: `--accent-strong` outline and `aria-pressed="true"`. Escape or Close keeps
what's placed. On the campus a placed item appears with a one-off three-frame sparkle (none under
Reduce Motion). No toast.

States:

| State | Look |
| --- | --- |
| Empty slot, on campus | Nothing, until you're within two tiles: dotted outline + E prompt |
| Empty, in lists | Dotted square (1.5 px `--btn-line`, as the Book's open tour cells), "Empty" in `--ink-2` |
| Available item | `--card` card, the item at whole-pixel scale, its name in `--ink` |
| Placed (current) | As available, `--accent-strong` outline, "Here now" in `--ink-2` |
| Placed elsewhere | As available, "In the café fan corner · moves here" in `--ink-2` |
| **Not yet earned** | Dotted card border; the item's art shown faded (art only, 45% opacity); name in `--ink`; below it "☆ Earn it: Sell out MIDNIGHT on tour" in `--ink-2` at full contrast; where it's countable, the count from the Book ("3 of 5 stops"). No padlock. `aria-disabled="true"`, still focusable; choosing it shows the condition as the dialog's status line, doesn't place it |
| Doesn't fit here | Not listed (a large item in an indoor slot) |
| Busy / error | Card shows its pressed state while saving; an error appears as the gallery's existing error line ("Couldn't place the star lantern: …") |

Game mode: **On** and **Quiet** list unearned items with their conditions; **Off** lists only what is
available (starter, earned, opened), as Agent 05 proposed; nothing placed is ever removed.

**Earning one** (On mode, with the existing hold-back rule: never while anyone needs you): one quiet
toast, "New decoration: Star lantern. Press E at an empty spot, or open Characters → Places."

### 1.4 "Open everything" (one way)

In the Agency Book's Collection section and in Settings → Agency game (Agent 05's two places), a
ghost button **Open everything…**. It opens a confirmation dialog:

> **Open everything now?**
> Every decoration, accessory and companion becomes yours for good. You won't earn them on tour or
> by exploring any more, and this can't be undone. Firsts and the tour carry on as before.
>
> [Keep earning] (ghost, focused first) [Open everything] (primary)

Escape = Keep earning. Afterwards the button is replaced by a line: "Everything is open (since
16 Dec 2026)." The word "wardrobe" is avoided because decorations come first.

## 2. Seasons and weather

Both are **cosmetic and local**: from the Mac's date, never from the internet (D41: a real-weather
source would be an external service, out of scope). Both are independent of the game mode: they're
how the campus looks, not rewards.

### 2.1 What changes, and what never does

- **Only the outdoors**: lawn, trees, shrubs, hedge, roofs' top edge, lamp posts, the terrace and the
  sky. Never inside a building: desks, studios, the lobby, the activity wall and every status mark
  stay exactly as today. This is the main contrast rule, and it makes most of the others easy.
- **Draw order**: floor → seasonal ground → props → people → **falling weather** → name tags, status
  badges, emotes, signs and plates, the activity wall. Badges, red tags and emotes are always drawn
  over weather and never dimmed, tinted or overlapped by it.
- **No global tint** over the world (no darkening for rain, no white-out for snow). Weather lives in
  the sky and the outdoor tiles.
- **Status colours stay out**: no seasonal or weather colour near the status trio (needs-you
  `#f07b6b`/`#bf3a2c`, working `#7cb9e0`, done `#8fd6a0`) as small round marks. In practice: no red or
  coral leaves (gold, amber, rose gold instead), rain and snow in neutral whites and silvers rather
  than blue, no round green dots. Same rule as C7.
- **Paths stay clear** (snow is "shovelled" off paths and the stage), so the walkable route and the
  tour stops read in every season.

### 2.2 Seasons (static art, no motion)

Meteorological seasons from the local date; the hemisphere setting flips them. One look per season,
always drawn from the theme's palette so every theme repaints it:

| Season | On campus |
| --- | --- |
| Spring | Blossom on some trees; a few petals lying on the lawn |
| Summer | Today's campus, unchanged (the reference look) |
| Autumn | Trees turn warm (gold, amber, theme accent); small leaf piles on the lawn |
| Winter | Snow on hedge tops, roof edges and up to ~60% of lawn tiles; bare-ish trees; paths clear |

Year-End Awards dressing (P6: fairy lights, red carpet, if approved) is Agent 05's event; it layers on
whatever season it is, so in the southern hemisphere it comes **without snow**. Its "red carpet"
should be a theme-accent carpet (e.g. `--accent-strong` family), not status red.

Per-theme colours (Agent 02 to confirm in art):

| Theme | Snow | Blossom / petals | Autumn leaves | Rain streaks |
| --- | --- | --- | --- | --- |
| PINK VENOM | silver white `#f3eef5` | bubblegum `#f6b3d0` | silver and gold | silver `#c9c5cf` |
| DREAM | pearl `#f7f2fc` (its star) | blush `#f3b9cf` | amber and lavender | lilac white |
| EUPHORIA | cream `#fffaf2` (its moon) | soft pink `#f6c6cf` | rose gold `#c48d7e` and honey | white |
| MIDNIGHT | ice `#d6e4ff` (its star) | violet blossom | violet and silver | silver `#c6c9e2` |
| Summer | none (see below) | none | none | none |

**Summer (dream house)**: no seasons and no weather. It's a permanent summer and its own look (D3,
D12). (PO decision 6.)

### 2.3 Weather

Made-up and deterministic: one weather per day, picked from the date (same all day, same on every
launch that day), mostly clear. Suggested mix: clear about 60% of days; light rain; in spring drifting
petals; in autumn drifting leaves; in winter snow. **No thunderstorms or lightning** (flashing),
nothing dark or stormy.

Each weather has two parts:

- **Sky and ground (still)**: a few pixel cloud bands across the sky that partly cover stars and moon
  on rain and snow days; small puddles on the terrace after rain; fresh snow. These stay under
  Reduce Motion.
- **Falling particles (moving)**: 1–2 art-pixel streaks, flakes, petals or leaves, over outdoor tiles
  and the sky only, masked out of every building.

Intensity levels and how much they may cover:

| Level | Particles on screen | Share of outdoor pixels covered at any moment | Opacity |
| --- | --- | --- | --- |
| Off | none, and no cloud bands or puddles | 0 | – |
| Gentle (proposed default) | ≤ 60 | ≤ 1% | ≤ 60% |
| Full | ≤ 150 | ≤ 3% | ≤ 70% |

- At the fit zoom (the whole campus), particles draw at whole device pixels and at half density, so
  the map doesn't look noisy at a glance.
- Speeds are slow: snow and petals drift, rain falls at a slant and no faster than a person walks;
  particles never flash or change brightness.
- **Reduce Motion**: no falling particles at all. Weather shows only in the still sky and ground
  (clouds, puddles, snow cover). Seasons are already still.
- Cost: particles in a fixed pool, drawn in screen space, no allocation per frame; a quiet campus
  under Gentle redraws at the existing frame loop only while particles are on screen.

### 2.4 Checks (for Agent 06 and my acceptance review)

A preview switch would let screenshots cover every case: e.g. `&season=winter&weather=snow`
(request to Agent 03). Then, in all four campus themes, at fit and at a close zoom:

- every status badge, red tag and emote over a snowy lawn, under Full rain and snow: still the
  strongest mark on screen; badges keep their own fill and outline, so their contrast is unchanged;
- building signs, room plates and name tags readable over snow (they have their own plates; check
  plates on the lawn edge);
- autumn and spring art carry no red, blue or green that reads as a status dot at fit;
- Reduce Motion: nothing falls; nothing twinkles faster than today.

## 3. Settings

A new section in Settings, directly after **Theme** (it's about how the campus looks), before
**Agency game**:

> **Seasons and weather**
>
> Seasonal looks `[On] [Off]`
> *The campus dresses for the time of year: blossom in spring, warm leaves in autumn, snow in winter.*
>
> Seasons follow `[Northern hemisphere] [Southern hemisphere]` (shown only when seasonal looks are on)
> *Winter starts in December in the north, in June in the south.*
>
> Weather `[Off] [Gentle] [Full]`
> *Made up on this Mac, one kind a day, and only outdoors. It never comes from the internet.*
>
> (when the system's Reduce Motion is on) *Reduce Motion is on, so nothing falls: weather shows only
> in the sky and on the ground.*
>
> (when the theme is Summer) *Summer's dream house stays sunny all year.*

Segmented controls like "Agency game" (`.seg`, `aria-pressed`). Defaults (PO decisions 1–3):
seasonal looks **On**; hemisphere **guessed from the Mac's region** (southern for regions such as
AU, NZ, ZA, AR, CL, BR, UY; northern otherwise; a local read, no network), changeable; weather
**Gentle**. Saved outside `game` (these are looks, not progress), e.g. top-level `#[serde(default)]`
fields, as Agent 07 decides.

No top-bar chip and no toast for the season or weather. The top bar stays as calm as P2 made it.

## 4. Accessibility and clutter

| Risk | Recommendation |
| --- | --- |
| Decorations at fit read as status (a red lantern, a round green planter, a speech-bubble-shaped sign) | C7 rule extended: no status colours, no round badge shapes, no ?, !, …, ✓ glyphs, nothing that blinks in decoration art. Agent 01 reviews each item at fit |
| Campus filling up | Ten slots, one of each item, every slot empty by default, no auto-placement, never more slots per agent |
| Decorations crowding work areas | No slot in any studio, near any desk, helper spot or the activity wall (1.1) |
| E prompts colliding (decorate vs talk) | E zones never overlap; people always win (1.1) |
| Locked items as a nag | Shown only in the picker and the Book; never on campus; plain condition, no padlocks, no counts of "x of 30 collected"; gone entirely in Off; Open everything for anyone who doesn't want to play |
| Faded art for locked items failing contrast | Only the art is faded; the name and condition text stay at full `--ink`/`--ink-2` (≥ 4.5:1 on `--card` in every theme); "☆ Earn it" text, so not by dimness alone |
| Picker by keyboard | Gallery Places rows and picker cards are buttons in tab order; Enter places; Escape closes (and in the standee step, goes back one step first, like the rename's Escape); focus returns to the opening element or to the campus |
| Screen readers | Place rows: "Café fan corner: star lantern" / "…: empty"; cards announce "Here now", "In the lawn west · moves here" or "Not yet earned. Earn it: …"; the E prompt is already `aria-live` |
| Pointer targets | Picker cards ≥ 72 px; place rows ≥ 32 px tall |
| Weather hiding status | Outdoors only, drawn under every tag, badge and emote, ≤ 3% coverage, no global tint (2.1) |
| Weather motion | Gentle default, Off available, nothing falls under Reduce Motion, no lightning or flashing, no brightness changes |
| Snow lowering contrast of plates and tags on the lawn edge | Plates and tags have their own fills; check in the 2.4 screenshots; if a plate sits on snow, its outline carries it |
| Every theme | Seasonal colours come from each palette (2.2); a look that works in one theme only isn't finished |

## 5. Decisions for the Product Owner

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | Seasonal looks on by default? | **On** |
| 2 | Weather default | **Gentle** (Off and Full available) |
| 3 | Hemisphere: a setting, guessed from the Mac's region? | **Yes**, guessed locally, changeable |
| 4 | One of each decoration at a time (placing it again moves it)? | **Yes** |
| 5 | How you place decorations | **E at a spot on campus + Characters → Places**, Book as catalogue only |
| 6 | Seasons and weather in Summer's dream house | **None** (it's always summer there) |
| 7 | Decorations in Summer's dream house | **Hidden**, kept for the campus themes (no slots in the house yet) |
| 8 | Slot list: the ten in 1.1, all empty to start | **Approve**; two spare kept for later |
| 9 | "Open everything" wording and its one-way confirmation | **As in 1.4** |
| 10 | Weather kinds: clear, light rain, petals, leaves, snow; no storms | **Approve** |

Changes how status is shown: **none**. Badges, tags and emotes are untouched; weather and decorations
are drawn beneath them and kept out of buildings and status colours.
