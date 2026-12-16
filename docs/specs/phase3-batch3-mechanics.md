# Phase 3 batch 3: mechanics proposal (decorations and unlocks, seasons, weather)

Owner: Agent 05 (Game Mechanics Designer). Drafted 2026-12-16 for D41. **Nothing here is approved.**
Agent 01 (look), Agent 02 (art) and Agent 07 (technical plan) are proposing in parallel; where this
needs something from them it says so, and their names, formats and slot choices win over the ones
assumed here. Item names below are illustrative; the art list is Agent 02's.

Builds on what exists (verified in code): Agency Firsts and Concert Tour (`src/game/achievements.ts`,
`src-tauri/src/game.rs`: `game.milestones`, `game.tour`, `game.visited`), the game switch On / Quiet /
Off (Settings → "Agency game"), the Agency Book (J) with Firsts and Tour sections, the toast hold-back
rule (`src/game/toasts.ts`), the café fan-corner standees of you and your chief of staff
(`campus/layout.ts`), and `wardrobe` in `office.json` (names today; D38: worn things live there,
never in `game`). Nothing seasonal or weather-related exists in code yet: P6 (Year-End Awards) is
still a proposal, but its window (15 Dec – 7 Jan) is open now.

Principles kept throughout: nothing touches the work; nothing is earned from usage, agents, tasks or
approvals; no streaks, timers, "limited" items or nagging; no randomness in rewards; status first;
the user's characters are never locked.

---

## 1. The unlock system (decorations now; companions and wardrobe later)

### 1.1 One rule, three sources

*Game decides what's available, wardrobe records what's placed or worn* (D38). An extra is
**available** when any of these is true:

| Source | Stored where | Notes |
| --- | --- | --- |
| It's in the **starter set** | code (catalogue) | Always, in every mode. |
| It's in `game.unlocked` | `office.json` | Stored when earned; never removed, by rebalance or mode change. |
| `game.openAll` is true | `office.json` | The one-way "open everything". |

**Characters as decorations are outside the unlock system entirely.** A standee, plush or poster of
*any* character (imported or original) is always available, in every mode (D38, Principle 8). The
only limits are technical, not game ones: a plush needs the character's small cut, and a collection
marked `modify: false` may limit what's shown (Agent 02 / Agent 07).

The same catalogue shape serves companions and accessories later: each extra is
`{ id, kind: "decoration" | "companion" | "accessory", unlock: "starter" | "achievement:<id>" | "season:<event>" | "discovery:<set>" }`.
A frontend catalogue and a matching backend list, like `FIRSTS` today, with a test that they agree.

### 1.2 Decorations catalogue (first release, about 18 original items)

**Starter set (always available, 6).** Enough to decorate every area on day one:

| Item (illustrative) | Fits |
| --- | --- |
| Potted star plant | floor, any area |
| Neon "ON AIR" sign | wall, lounge or lobby |
| Lightstick stand | floor, café or lobby |
| Bean-bag pile | floor, lounge |
| Original album poster | wall, any |
| Flower cart | terrace |

**Earned extras (4), campus play only, each reusing an achievement that already exists:**

| Item (illustrative) | Earned by (existing achievement) | Why this one |
| --- | --- | --- |
| Mirror ball | `tour-fan-meeting`: first performance at the lounge karaoke | Lounge item for a lounge show |
| Gold record frame | `tour-recording`: first performance in a vocal booth | Sound Lab tie-in |
| Terrace fountain | `open-house`: stepped into all seven areas | Rewards exploring |
| World-tour banner | `world-tour`: all five stops in all four cities | The one long goal |

Deliberately **not** used: Debut, Fan letter, Q&A (work), New studio and Full line-up (rooms are
repos, i.e. work), Makeover and Concept change (customising should never feel like a chore list).
Someone who never hands off a task misses nothing. If D38's accessory mapping (one per city on
Sold out, mic headset on Finale) is built later, it uses *different* achievements from these, so
one show doesn't unlock a pile at once.

**Seasonal items (8, two per event, section 2.4).** Same rules, plus they're included in open-all.

Optional, only if the Product Owner wants it (decision M-6): **campus discovery** (D37 proposal),
one decoration per discovery set. Nothing in this batch depends on it.

### 1.3 Earning, backfill and toasts

- Earning happens in the backend when the achievement is awarded (same place the First or tour
  achievement is stored): the linked extra goes into `game.unlocked` with the same timestamp.
- **Backfill on load:** extras whose achievement is already in `game.milestones` are added silently
  (no toast), so the user's existing tour progress counts the day this ships.
- **Toast:** no second toast. The existing achievement toast gains one line, e.g. "Fan meeting ·
  the Mirror ball is on your shelf". Same hold-back rule (never while anyone needs you), On mode only.

### 1.4 Placing decorations

- **Slots, not free placement.** Fixed, non-blocking slots in `campus/layout.ts`, a handful per area
  (lobby, café, lounge, terrace), at most 12 per campus (architect plan §7), chosen by Agent 01 so
  `layout.test.ts` reachability holds. One item per slot; every slot can be empty. Each slot accepts a
  fit (floor, wall, terrace); mechanics only need that tag.
- **Defaults keep today's campus:** the café fan corner's two standee slots start as you and your
  chief of staff, exactly as now; every new slot starts empty. Nothing is placed automatically, ever.
- **How:** E at a slot opens a small picker; the Book's Collection section has a "Decorate" list too.
  Picking never interrupts anything: N, ⌘K and the top-bar counts work throughout.
- **Picker contents:** characters (any, by collection, with provenance), then available extras, then
  (On and Quiet only) not-yet-available extras dimmed with their condition in plain words ("Perform at
  the karaoke screen in the Artist Lounge"). No padlocks, no "x of 18" meter.
- Summer theme: no campus, so no slots; placements are kept and reappear on the campus themes.
  Placements are shared across the four campus themes (one campus, different looks).

### 1.5 Open everything (one-way)

- **Where:** a button in the Book's Collection section and in Settings → "Agency game" (shown in
  every mode, including Off, so nobody has to switch the game on to skip it).
- **Confirmation** (the shared dialog style): "Make every decoration, companion and accessory
  available for good? Tour and Firsts still work as before, but nothing will be locked again. This
  can't be undone." Buttons: **Open everything** / **Keep playing for them** (default focus on the
  second).
- **Effect:** `game.openAll = true`. Covers present *and future* extras, seasonal ones included.
  No achievement is awarded or faked; the trophy cases stay honest. Turning the game Off or On later
  changes nothing.

### 1.6 Game modes

| | On | Quiet | Off |
| --- | --- | --- | --- |
| Place, change, clear decorations | yes | yes | **yes** (decorating is customising) |
| Character decorations | all | all | all |
| Extras choosable | starter + unlocked (+ all if openAll) | same | same |
| Not-yet-available extras listed with condition | yes | yes | **not listed** |
| New unlocks earned | yes | yes | no (as for Firsts; caught up by backfill when switched back) |
| Unlock toast line | yes | no | no |
| Already-placed items | stay | stay | **stay** (in `wardrobe`, untouched by mode) |

Nothing is ever lost in any mode.

### 1.7 Saved data (all `#[serde(default)]`, old files load unchanged)

| Field | Type, default | Notes |
| --- | --- | --- |
| `game.unlocked` | `Map<extra id, unix ms>`, `{}` | Already proposed under D38. |
| `game.openAll` | `bool`, `false` | Already proposed under D38. |
| `game.seasons` | `Vec<String>`, `[]` | Events seen, e.g. `"awards-2026"` (section 2). |
| `wardrobe.decor` | `Map<slot id, decor value>`, `{}` | Value must say the kind for characters (standee / plush / poster + character id) or name an extra; exact shape is Agent 07's. |
| ambience settings | see 2.6 / 3.5 | Not game state. |

Backend validation: `set_decor(slot, value)` accepts only known slots, a fitting kind, and an
available value (any character; an extra only if starter, unlocked or openAll). Not gated by mode.

---

## 2. Seasons

### 2.1 Two layers

Seasons split into two independent layers, which is also the answer to the hemisphere question:

| Layer | Driven by | Hemisphere-dependent? | What it does |
| --- | --- | --- | --- |
| **Nature season** | local month + hemisphere | **yes** | How the outdoors looks (trees, lawns, flower beds) and which weather is possible. |
| **Events** | fixed local calendar dates | no | Festive dressing on campus for a few weeks, and two seasonal decoration items each. |

So in Australia in December: nature says **summer** (green lawns, full trees, warm weather), the
event says **Year-End Awards** (fairy lights, red carpet, gold confetti). In Seoul or London the
same event sits over **winter** (frost, possible snow). The Awards dressing itself contains no snow;
snow belongs to winter weather only.

### 2.2 Nature seasons (meteorological, as used in Australia)

| Season | Northern | Southern | Campus look (mechanics only; visuals Agent 01/02) | Weather it allows |
| --- | --- | --- | --- | --- |
| Spring | Mar–May | Sep–Nov | blossom on garden trees, flower patches in bloom | clear, cloudy, light rain, petal breeze |
| Summer | Jun–Aug | Dec–Feb | full green, brighter lawns, parasols open | clear, cloudy, light rain |
| Autumn | Sep–Nov | Mar–May | warm-tinted trees, a few leaves on the lawn | clear, cloudy, light rain, leaf fall, mist |
| Winter | Dec–Feb | Jun–Aug | bare-ish trees, frosty lawns | clear, cloudy, light rain, mist, snow |

Changes apply to existing outdoor props (garden trees, shrubs, flower patches, lawns) as tints or
variants, not new props, so no layout or reachability change.

### 2.3 Event calendar (fixed dates, every year)

Four events, about ten weeks a year in total; the rest of the year is just the nature season, which
keeps the campus calm.

| Event | Dates (local) | K-pop flavour | Campus dressing (illustrative) |
| --- | --- | --- | --- |
| **Year-End Awards** (P6) | 15 Dec – 7 Jan | award-show season | fairy lights on lamp posts, red carpet to the lobby, gold confetti on the stage |
| **Fan Love Week** | 8 – 21 Feb | fan letters, fan-made gifts | heart garlands in the café, letters on the fan-corner wall |
| **Campus Festival** | 15 – 31 May | university festival season, idols performing at campus stages | bunting over paths, lanterns on the terrace, festival banner on the stage |
| **Costume Party** | 24 Oct – 7 Nov | idol costume parties | pumpkin lanterns, bats on the lobby sign, cobweb in the lounge |

Not proposed now: lunar-calendar holidays (Seollal, Chuseok) need a dated table updated each year
(decision M-8). Optional extra: an **Agency anniversary** week from the date the game was first
welcomed (needs one more saved date; decision M-8).

Rules: dates use the Mac's local date; windows include both ends; outside the four campus themes
(Summer's dream house) nothing seasonal shows. Event dressing never takes a decoration slot and never
replaces the user's placements; it's an extra layer that disappears when the event ends.

### 2.4 Seasonal decoration items, earned without FOMO

| Event | Items (illustrative) |
| --- | --- |
| Year-End Awards | award trophy display, gold garland |
| Fan Love Week | fan-letter wall, heart lightstick |
| Campus Festival | festival lantern string, food-stall sign |
| Costume Party | pumpkin lantern, costume rack |

**How they're earned (recommended, "arrives with the season"):** the first time the app is open
during an event (game On or Quiet), that event's two items are added to `game.unlocked` and the
event id to `game.seasons`. Nothing to do, nothing to chase: being there once is enough.

Why this is FOMO-free:
- Every event comes back every year; an item missed this year arrives next time.
- Open everything (1.5) makes them all available at once, any day.
- Once available, an item is kept for good and **can be placed any time of year** (a pumpkin in July
  is the user's choice).
- No seasonal achievements, no trophies that only exist in a window, no countdown or "ends in".
- The Book lists each seasonal item with "Arrives with the Costume Party (from 24 Oct)", nothing more.

Alternative (not recommended): earn them by an event activity, e.g. Awards Night on the stage. It's
more "getting", but it adds a task to a window, which is what FOMO is made of.

One quiet toast per event at most ("The Year-End Awards are on: 2 new decorations on the shelf"),
On mode, hold-back rule, once per event per year.

### 2.5 Interaction with themes

- The four campus themes keep their palettes; seasonal changes are prop variants and overlays drawn
  with the theme's colours (Agent 01 checks contrast for each theme × season).
- MIDNIGHT stays night (D34: a fixed mood per theme, not the clock); seasons don't change time of day.
- Summer theme: no campus, so no seasons, events or weather there.

### 2.6 Settings

Settings gets a new **Campus** (or "Ambience") section, separate from "Agency game", because seasons
and weather are scenery, not game, and should work with the game Off:

| Setting | Options | Default |
| --- | --- | --- |
| Seasonal looks | On / Off (Off: an evergreen campus, no event dressing) | On |
| Hemisphere | Automatic / Northern / Southern | Automatic: from the Mac's time zone (e.g. `Australia/*` → Southern), no network |

Turning seasonal looks Off doesn't stop seasonal items arriving (that's game, governed by the game
switch). The game switch Off doesn't hide seasonal looks.

---

## 3. Weather (cosmetic, local, deterministic)

### 3.1 Kinds

| Weather | On campus (mechanics only) | Allowed in |
| --- | --- | --- |
| Clear | nothing extra | all seasons |
| Cloudy | soft cloud shadows drifting over lawns | all |
| Light rain | thin rain over outdoor tiles, wet sheen on paths | all |
| Petal breeze | a few blossom petals drifting | spring |
| Leaf fall | a few leaves drifting | autumn |
| Mist | light haze at the lawn edges | autumn, winter |
| Snow | light snowfall, then white lawns | winter |

Deliberately none: thunderstorms (flashes: photosensitivity and alarm), heavy rain or darkening,
wind that moves props. Weather never changes what agents or the avatar do.

### 3.2 How it's chosen

- **One weather per local day**, from a seed of the local date (e.g. a hash of `YYYY-MM-DD`) and a
  fixed weight table per nature season. It changes at local midnight, or when the app is opened on a
  new day. The same date gives the same weather on every Mac, so preview and tests are reproducible.
- **Starting weights** (balance, to tune with Agent 01):

| Season | Clear | Cloudy | Light rain | Seasonal special | Mist | Snow |
| --- | --- | --- | --- | --- | --- | --- |
| Spring | 45 | 25 | 15 | petal breeze 15 | – | – |
| Summer | 60 | 25 | 15 | – | – | – |
| Autumn | 40 | 25 | 15 | leaf fall 15 | 5 | – |
| Winter | 40 | 25 | 10 | – | 10 | 15 |

- Smoothing rule: no more than two rainy (rain or snow) days in a row; a third becomes cloudy.
- During an event, weather follows the nature season as normal (Awards in Sydney: summer weather;
  in Seoul: maybe snow).
- With seasonal looks Off: only clear, cloudy and light rain, from the summer weights.

**Weather is never tied to any reward.** No "photo in the snow" First, no item for rainy days: a
date-seeded draw tied to rewards would be a random reward (Principle 5) and a reason to check in.

### 3.3 Status always wins

- Weather is drawn **only over outdoor tiles** (lawns, paths, the Dreamscape terrace), never inside
  buildings where agents sit, and always **under** status lights, needs-you badges, red tags, name
  tags, speech bubbles and every UI panel.
- No weather dims or recolours the campus enough to change status-colour contrast (Agent 01 checks).
- Under Reduce Motion: no falling particles; a still version only (wet sheen, white lawns, haze).

### 3.4 Real weather (option only; needs its own approval)

A real-weather source would be an external service (D41). If wanted: a free keyless forecast API,
called at most a few times a day with a coarse location (city-level, chosen by the user in Settings,
never automatic geolocation), falling back to the local seeded weather offline. Costs: a network
call and the user's rough location leaving the Mac, a new dependency surface, and real weather can
be gloomy for days. **Recommendation: not now**; the seeded weather keeps everything local.

### 3.5 Settings

| Setting | Options | Default |
| --- | --- | --- |
| Weather | On / Off (Off: always clear) | On (decision M-7) |

Nothing about weather is saved; it's derived from the date. Only the switch is stored.

---

## 4. What could go wrong

- **Clutter**: decorations + event dressing + weather at once. Mitigated by fixed slots (≤ 12),
  dressing on existing props, outdoor-only weather, and both switches. Agent 01 to review the busiest
  case (a December evening in MIDNIGHT with every slot full).
- **Contrast**: snow and lights near status colours. Weather and dressing drawn under all status
  layers; Agent 01 checks each theme.
- **Locks feeling like nags**: conditions in plain words, nothing listed in Off, no counters, open
  everything one click away.
- **Clock changes**: changing the Mac's date can bring an event early. Harmless (nothing competitive);
  the backend uses local date, and an unlock earned that way simply stays.
- **Timing this year**: the Awards window closes 7 Jan 2027. If batch 3 ships after that, the first
  Awards are December 2027; don't rush to catch the window.
- **Art supply**: 18 original decorations plus seasonal variants of existing props is a real load for
  Agent 02; a smaller first cut (starter 6 + earned 4 + Year-End 2) works on its own.

---

## 5. Decisions for the Product Owner

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| M-1 | Decoration catalogue for the first release | as in 1.2 (6 starter, 4 earned, 8 seasonal) · smaller first cut (6 + 4 + Year-End 2) · different split | **Smaller first cut**, other events' items added before each event |
| M-2 | Which achievements unlock the 4 earned decorations | as in 1.2 (karaoke show, vocal-booth show, Open house, World tour) · other campus-play achievements | **As in 1.2**; never work Firsts |
| M-3 | Decorations in game Off | placeable from what's available (unearned not listed) · hidden | **Placeable**: decorating is customising |
| M-4 | Open everything: where and what | Book + Settings, covers present and future extras incl. seasonal · Book only | **Book + Settings, covers everything**, with the confirmation in 1.5 |
| M-5 | How seasonal items are earned | arrive the first time the app is open during the event · an event activity (e.g. Awards Night) | **Arrive with the season** (no task in a window) |
| M-6 | Campus discovery as a further unlock source | yes · not now | **Not now**; revisit with companions |
| M-7 | Defaults for the new switches | Seasonal looks On / Weather On / Hemisphere Automatic · weather Off by default | **All On, hemisphere Automatic** (gives Southern for you), pending Agent 01's calm check |
| M-8 | Event calendar | the four in 2.3 · Year-End Awards only for now · add lunar holidays or an agency anniversary | **The four**, built one at a time; no lunar table; anniversary later if wanted |
| M-9 | Real weather | local seeded only · real-weather service (external, location leaves the Mac) | **Local seeded only** |
| M-10 | Seasonal items out of season | placeable all year once available · only during their event | **All year**: the user's choice |
