# Game mechanics

Owner: Agent 05 (Game Mechanics Designer). The proposals below await the Product Owner's approval,
one by one; each approved one is logged in `DECISION-LOG.md` before any work starts. Drafted
2026-12-15.

**Status (2026-12-16).** Built: P0 (game switch) and a revised P2 (eight Agency Firsts) under D29,
plus the Concert Tour under D30; the contract is `docs/specs/agency-firsts-and-tour.md`, which wins
where it differs from P0/P2 below. Still proposals only: P1, P3–P6, and the Phase 3 collection
proposal (D37) at the end of this document.

## Principles

1. **Never touch the work.** Mechanics never change what agents do, how many run, how much of the
   user's Claude plan they use, the prompts or contract they're given, or how tasks are routed. No
   game data ever reaches a Claude session.
2. **Reward what the user does anyway**, or simply being there: handing off a task, reading a brief,
   answering a question, visiting campus places, customising.
3. **Never reward spending**: no rewards for usage, tool calls, hires, agent count, or approving
   faster. Every work-related reward has a small **daily cap**, so one agent earns as much as ten.
4. **No pressure**: no punishing absence, no streaks, nothing that expires for good, no nagging or
   game notifications. Progress is never lost or lowered, including by rebalancing.
5. **No money, no gambling**: no purchases, no loot boxes, no random rewards. Every reward is listed
   in advance with how to earn it.
6. **Status first**: game feedback never covers, outranks or delays who needs the user.
7. **Optional**: one setting turns the whole game layer off (or quiet) without losing progress.
8. **The user's characters are never locked.** The imported pack is always fully wearable; rewards
   are original extras around it (decorations, accessories, companions).

## Events the app already observes

| Event | Where it comes from | Used for rewards? |
| --- | --- | --- |
| A request handed off; a route chosen; a Raggy question answered | `delegate`, `choose_route`, `answer_request` | Yes, capped |
| A brief read; an agent's question answered | `mark_seen`, `answer_ask` | Yes, capped |
| A room added; a department chosen | `add_room`, `set_room_style` | First time only (milestones) |
| A theme or look chosen | `set_theme`, `set_look` | First time only (milestones) |
| The user walking to a place | The world (frontend only, not saved today) | Yes, via place activities (new) |
| An agent hired, finished, cleared, removed | `spawn_agent`, state `done`, `reset_agent`, `remove_agent` | **No** (would reward running more agents) |
| `waiting` → `working` (a permission granted) | Agent state | **No** (would reward approving faster) |
| Tool calls (`work`), usage, limits | Snapshot, `usage.rs` | **No** (would reward spending) |

New, needed by the proposals: an **E interaction at a place** (café counter, karaoke screen, stage,
photo arch), handled in the frontend and reported to the backend as one validated `game_event`.

## Proposals (awaiting approval)

Six mechanics plus one switch, designed to fit together: **activities** and **work moments** give
**Fame**; Fame, **milestones** and **stamps** unlock items on the **collection shelf**; the **season**
adds a few seasonal items. All of it lives in one place, the **Agency Book** (a panel, proposed key
`J`), plus the trophy cases already in the lobby's hall of fame.

### P0. Game layer switch (cross-cutting)

| | |
| --- | --- |
| User does | Settings → "Agency game": **On** / **Quiet** (no toasts or top-bar chip; the Book still works) / **Off** (nothing shown, nothing earned). |
| Data | `game.mode`: `"on" \| "quiet" \| "off"`, default `"on"` (see questions). |
| Risk | None; turning it off keeps all saved progress. |

### P1. Agency Fame (XP and level)

| | |
| --- | --- |
| User does | Nothing new. Fame comes from moments that already happen, each capped per local day. |
| Events | `mark_seen` of a finished brief, `answer_ask`/`answer_request`/`choose_route`, `delegate`, place activities (P4), the first campus open of the day. |
| Reward | Fame points; levels with agency titles: **Trainee** (1–4), **Rookie** (5–9), **Rising Star** (10–19), **Idol** (20–34), **Headliner** (35–49), **Legend** (50+). Each level unlocks something on the shelf (P5). |
| UI | A small muted star chip with the level, at the far right of the top bar, after the counts and usage bar. Level-up is one soft toast, **held back while anyone needs you** and dropped (not queued up) if several pile up. Never on the activity wall. |
| Data | `game.fame: u64 = 0`, `game.today: { day: String = "", earned: Map<String,u32> = {} }` (resets each local day; only caps, nothing lost). |

Fame table and caps:

| Source | Fame | Per day |
| --- | --- | --- |
| First time the campus is opened today ("welcome back") | 5 | 1 |
| Reading a finished brief | 3 | 3 |
| Answering a question or choosing a route | 3 | 3 |
| Handing off a task to Raggy | 3 | 1 |
| A place activity (P4), each place | 2 | 1 per place (4) |
| **Daily total cap** | | **30** |

Balance: a calm day with one agent reaches about 15–25; a busy day with ten agents still stops at
30, and at most 21 of that can come from work moments (the rest is places and showing up). 100 Fame
per level, flat: roughly a level every 4–7 active days; Legend takes most of a year of occasional
use. No level is ever lost; missed days cost nothing (there is no "today's quota").
Risks: rewarding hand-offs could nudge extra requests (mitigated: 1 per day, 3 Fame). Fame is never
shown as a rate ("per day") to avoid a target feeling.

### P2. Milestones ("Agency Firsts")

| | |
| --- | --- |
| User does | Things they'd do once anyway, plus exploring. One-time, never lost. |
| Events | Existing commands (first time only) and P4 activities. |
| Reward | A trophy in the lobby's **hall of fame** cases, an entry in the Agency Book, and some unlock a shelf item. |
| UI | Trophy cases fill in over time; one quiet toast (same hold-back rule as P1). |
| Data | `game.milestones: Map<String, i64> = {}` (id → time earned). |

Starting set (12): **Debut** (first hand-off), **Fan letter** (first brief read), **Q&A** (first
question answered), **New studio** (first room added), **Full line-up** (a room in every department),
**Makeover** (first look chosen), **Concept change** (first theme change), **Campus tour** (step into
all seven areas), **Barista's regular** (first café order), **Encore** (first karaoke song),
**Spotlight** (first stage performance), **Photocard** (first photo at the arch).
Deliberately no count milestones ("100 tasks", "50 agents"): they scale with usage.
Risk: on first launch, existing users already did many of these. Proposal: award what is already
true (rooms, looks, theme) silently, in one "Welcome to the agency" Book entry (question below).

### P3. Daily schedule card (no-pressure dailies)

| | |
| --- | --- |
| User does | Glances at today's card in the Agency Book: three small **campus** suggestions, e.g. "Order a drink at the Comeback Café", "Wave to Raggy", "Peek into the Vocal Booths". Never about work: no "hand off 3 tasks", no "hire". |
| Events | Walking to a place / P4 activities. |
| Reward | One **stamp** per completed item; every **8 stamps** (on any days, in any order) lets the user **choose** one shelf item (P5). |
| UI | Only inside the Book. No reminder, no badge, no "ends in" timer. An unfinished card is simply replaced next day; stamps already earned stay. |
| Data | `game.card: { day: String = "", items: Vec<String> = [], done: Vec<String> = [] }`, `game.stamps: u32 = 0`. |

Balance: at most 3 stamps per day, so a choice every 3+ days of play; skipping a week changes
nothing. Items are picked deterministically from the date (no rerolling, no randomness to chase).
Risk: even a card can feel like a to-do list. Mitigation: Quiet mode hides it entirely; wording is
"ideas for today", never "tasks".

### P4. Campus places

All are E interactions at existing places, purely cosmetic, cancellable with Esc or by walking away,
never modal. **N (next person waiting) always works mid-activity**, and the top-bar counts stay
visible throughout.

| Place | User does | Shows | Reward |
| --- | --- | --- | --- |
| Comeback Café counter | Picks a drink from the menu board | Avatar carries the cup, can sit at a table | 2 Fame, milestone, card item |
| Artist Lounge karaoke | Picks a song (original, made-up titles; no real lyrics or music) | Avatar at the mic, notes float, lounge lights pulse ~8 s | 2 Fame, milestone, card item |
| Dreamscape stage | "Perform" | Spotlights on, avatar does the wave/dance frames ~8 s | 2 Fame, milestone, card item |
| Dreamscape photo arch / frame | "Take a photo" | A photocard of the avatar (current look, companion, theme) added to the Book's album | 2 Fame, milestone, card item |

Data: `game.photos: Vec<{ at: i64, theme: String, look: String, companion: String, place: String }>`
= [] (descriptions, not images; capped at 48, the user deletes, never auto-deleted).
Risks: animation getting in the way (keep short, skippable); sound (none proposed; any audio would be
a separate proposal, off by default).

### P5. Collection shelf (unlockables)

| | |
| --- | --- |
| User does | Opens the shelf in the Agency Book, sees every item and exactly how to get it, places or wears what they've earned. |
| Rewards | Original art only (Agent 02), three kinds: **campus decorations** (e.g. star lanterns, plush pile, neon "ON AIR" sign, extra flower beds, a fountain), **wardrobe accessories** (overlays: headphones, star clip, bucket hat, mic headset), **companions** (small original creatures that follow their owner: e.g. a star sprite, a cloud puff, a cassette bot; no lookalikes of any existing brand). |
| How earned | Levels (one item per level to 20, then every 5), some milestones, and stamp choices (P3). No currency, no randomness. |
| UI | A shelf grid; locked items show their condition in plain words ("Reach Rookie"), not a padlock wall. Decorations go into fixed, invariant-safe slots (terrace, café, lobby, lounge) chosen from a short list. |
| Data | `game.unlocked: Map<String, i64> = {}` (earned items are stored, so a rebalance never takes one away), `game.decor: Map<slot, item> = {}`, `game.wardrobe: Map<person, Vec<item>> = {}`, `game.companions: Map<person, item> = {}` (person keys as in `looks`). |

Balance: about 30 items in the first release (10 decorations, 12 accessories, 8 companions), enough
for roughly the first 20 levels plus stamp picks. Agents can wear accessories and have companions
too (cosmetic, set by the user).
Risks: decorations crowding the calm campus (cap: one item per slot, a handful of slots per area);
wardrobe overlays need the Phase 3 accessory system; slots must keep the reachability invariants in
`layout.test.ts`.

### P6. Seasonal event: "Year-End Awards" (yearly, 15 Dec – 7 Jan)

| | |
| --- | --- |
| User does | Enjoys the dressed-up campus; can attend **Awards Night** on the stage (a P4 variant) and collect three seasonal stamps from a special card. |
| Events | The local date; P4 activities. |
| Reward | Seasonal look on campus (snow on lawns, fairy lights on lamp posts, a red carpet into the lobby), the **Awards Night** milestone, three seasonal shelf items (snow globe, award trophy display, garland), and a cosy **Agency Year** page in the Book: places visited, photos taken, firsts earned. No productivity stats. |
| No FOMO | The event returns every year; anything not collected can also be chosen with ordinary stamps at any time after its first season. Nothing is "limited". The seasonal look follows the chosen theme (not Summer's dream house) and can be switched off. |
| Data | `game.seasons: Vec<String> = []` (seasons seen, e.g. `"awards-2026"`). |

Risk: snow and lights adding clutter or lowering contrast on status lights; Agent 01 to check.

### Saved data summary

One new `Persisted` field, `game`, with `#[serde(default)]`; every inner field also defaults, so old
`office.json` files load unchanged and an older build ignores it.

| Field | Type | Default | Mechanic |
| --- | --- | --- | --- |
| `mode` | `"on" \| "quiet" \| "off"` | `"on"` | P0 |
| `fame` | u64 | 0 | P1 |
| `today` | `{ day, earned }` | empty | P1 caps |
| `milestones` | Map id → time | {} | P2 |
| `card`, `stamps` | `{ day, items, done }`, u32 | empty, 0 | P3 |
| `photos` | list (≤ 48) | [] | P4 |
| `unlocked`, `decor`, `wardrobe`, `companions` | maps | {} | P5 |
| `seasons` | list | [] | P6 |

Caps and awards are applied **in the backend** (one `game_event(kind)` command plus hooks inside the
existing commands), validated against a fixed list of kinds, and saved with the normal debounced save.

## Suggested build order

1. **P0 + P2 milestones** from existing commands only, shown in the hall-of-fame cases and a first
   Agency Book. Smallest slice, no new art beyond trophies, proves the data and toast rules.
2. **P1 Fame** with caps and the top-bar chip.
3. **P4 places**: photo arch and café first (they feed the Book), then karaoke and stage.
4. **P5 shelf**, decorations and companions first; wardrobe once Phase 3 overlays exist.
5. **P3 schedule card and stamps.**
6. **P6 Year-End Awards**, targeted at December 2027 (this year's window closes before it could ship
   properly); a spring event could follow the same pattern.

## Questions for the Product Owner

1. Approve, change or drop each of P0–P6 (separately)?
2. Should the game layer default to **On** or **Quiet** for you?
3. Should hand-offs give Fame at all (1 per day), or only reading and answering?
4. On first launch, award milestones you've already done (rooms, looks, theme)?
5. Names: "Fame", the level titles, "Agency Book", key `J`: keep or rename?
6. Companions and accessories: may agents wear them too (set by you), or only your avatar?
7. Any sound for karaoke or the stage (off by default), or keep IDOLVERSE silent?
8. Seasonal event: Year-End Awards first, or another theme or date you prefer?

## Phase 3: collection proposal (awaiting approval)

Drafted 2026-12-16 for D37. Nothing here is approved. Agent 02 is proposing the art, the collection
format and the importer in `CHARACTER-SYSTEM.md` at the same time; where this section needs
something from that work it says **(Agent 02)**, and their names and formats win over the ones
assumed here.

### What the collection is made of

| Thing | Where it comes from | Can the game ever lock it? |
| --- | --- | --- |
| **Characters, imported** (today's pack; later the user's official SKZOO/BT21 assets, D21/D23) | The user's own files, local only | **Never** (Principle 8). |
| **Characters, original** (any IDOLVERSE characters Agent 02 draws) | The repo | Not recommended (see the options). |
| **Companions** (small original creatures that follow their owner) | Original art (Agent 02) | Some, in option B. |
| **Wardrobe accessories** (overlays: headphones, star clip, bucket hat, mic headset…) | Original art (Agent 02); needs the overlay system | Some, in option B. |
| **Character decorations** (a standee, plush or poster of a character, placed in fixed slots) | Drawn from a character's own sprite | Never: it's the user's character. |

### Options

**A. Open wardrobe: everything chosen, nothing earned.** Every character, companion and accessory is
available from the start, in every mode. The game layer adds only recognition: a **Collection**
page in the Agency Book and two or three new Firsts for customising (e.g. "Best friend": first
companion chosen; "Styled": first accessory worn), which unlock nothing.
- For: zero risk of locking anything the user relies on; smallest build; no new game state beyond
  the Firsts. Customising stays customising.
- Against: the Concert Tour and Firsts stay purely trophies; collecting has no "getting" in it.

**B. Open characters, a few earned extras (recommended).** All characters, original and imported,
are always available, in every mode. Companions and accessories come in two halves:
- **Starter set, always available** (about half: e.g. 4 companions, 6 accessories), so dressing up
  never waits on the game.
- **Earned extras**, each with one listed condition shown in plain words, from **campus play only**:
  Concert Tour stops and cities, Open house, and campus discovery (below). **No extra is tied to a
  work First** (Debut, Fan letter, Q&A): that keeps any link between real work and getting things at
  zero, and someone who never hands tasks to the chief of staff misses nothing.
- **"Open the whole wardrobe"**: a button in the Book's Collection page (and in Settings under
  "Agency game") that makes every extra available for good, for anyone who'd rather not play for
  them. One-way and permanent, so turning the game back on later never re-locks anything.

Example mapping (names illustrative; the art list is Agent 02's):

| Extra | Condition |
| --- | --- |
| One accessory per tour city (e.g. a pink star clip for PINK VENOM, a moon pin for MIDNIGHT) | **Sold out** in that city |
| A companion (e.g. a cassette bot) | **World tour** |
| A companion (e.g. a cloud puff) | **Open house** (all seven areas) |
| Mic headset | **Finale** (first stage performance) |
| One companion or accessory per discovery set | **Campus discovery** (below) |

- For: uses only mechanics that are already approved and built (Firsts, Tour); collecting gets a
  little "getting" without currency, levels or randomness; the safety valve means nobody is stuck.
- Against: needs saved unlocks and a lock hint in the gallery; more art (the extras) before it
  feels complete.

**C. Choose-your-reward tokens.** Every achievement (Firsts and Tour, 15 today) gives one **pick**;
the user spends a pick on any companion or accessory they like. Characters stay always available.
- For: the user chooses what they get; no item is stuck behind one task they dislike.
- Against: a pick is a currency in all but name; it brings the work Firsts back in as a reward
  source; more state (picks held, picks spent) and a "spend" moment that can feel like a shop. It
  overlaps the stamp choices of P3 (Phase 5); better to decide there.

**Recommendation: B**, with A as the fallback if the Product Owner prefers no unlocks at all.
Characters are never part of any unlock, in any option.

### Campus discovery (B only; optional)

Small, findable moments on the campus, each a one-time E interaction at an existing prop, frontend
validated and sent as one new `game_event` kind (`discover` + a fixed id). Proposed first set:
- **Meet the team**: press E beside each of the seven agency staff (their card already opens on E;
  meeting all seven completes the set).
- **Hidden corners**: three to five out-of-the-way props worth a look (e.g. the lounge bookcase,
  the café's dessert case, the lounge games set-up, the Dreamscape photo arch), chosen by Agent 01 so nothing new
  clutters the campus.

Nothing is timed, hidden behind randomness, or nagged about; the Book lists every discovery with a
plain hint ("Have a look at the bookcase in the Artist Lounge"). Not available in Summer (no campus),
like the tour. Discovery could also become a few new Firsts; that's a separate question.

### How it shows

- **Character Gallery (C)**: characters grouped by collection, each group headed with its name and a
  provenance chip, **Original** or **Imported · stays on this Mac** (provenance comes from the
  collection data **(Agent 02)**; a pack without the field reads as imported). Two new tabs or rows
  per person: **Companion** (one, or none) and **Accessories** (a few, from fixed overlay slots).
  In option B an unearned extra shows dimmed with its condition in plain words ("Sell out a city on
  tour"), never a padlock wall; in **Off** mode unearned extras are simply not listed.
- **Agency Book (J)**: a third section, **Collection**, after Firsts and Tour: each collection with
  its provenance and how many characters it has; then the extras shelf (starter, earned with the
  date, not yet earned with its condition) and, in B, the discovery list and the "Open the whole
  wardrobe" button. Deliberately **no "x of 33 collected" or "x worn" meter for characters**: all are
  available, and a worn count would grow with the number of agents.
- **Toasts**: one quiet toast when an extra becomes available, with the existing hold-back rule
  (never while anyone needs the user), On mode only.
- **Campus**: companions walk a step behind their owner, drawn under status lights, bubbles and
  name tags, never blocking a path; they don't follow helpers. Summer's dream house hides them (like
  looks there), unless the Product Owner prefers otherwise.

### Earned or simply chosen

| | Option A | Option B | Option C |
| --- | --- | --- | --- |
| Characters (any collection) | chosen | chosen | chosen |
| Character decorations | chosen | chosen | chosen |
| Starter companions/accessories | chosen | chosen | n/a (all by pick) |
| Other companions/accessories | chosen | earned by campus play, or opened at once | one per achievement, picked |

Who can wear them: the user, the chief of staff and agents, **only when the user sets it**. Unlike
looks, companions and accessories are **never handed out automatically**, so more agents never means
more stuff on screen, and nothing about the extras scales with agent count.

### Always available, whatever the game mode

Game **Off** (and Quiet) loses nothing the user relies on:
- every character in every collection, the gallery, every look already chosen, provenance labels;
- every companion and accessory already worn keeps being worn and shown, and can be changed among
  the available ones (starter + anything earned or opened); character decorations;
- nothing earned is ever removed, including by a later rebalance or by switching modes.

Off only stops new unlocks, toasts, lock hints and the Book, as it already does for Firsts.

### What would need new saved state

All in `office.json`, every field `#[serde(default)]`, so old files load unchanged and older builds
ignore them. Names are proposals for the Backend Developer and Lead Developer.

| Field | NEW? | Type, default | Options | Why it isn't derived |
| --- | --- | --- | --- | --- |
| `outfits` (top level, **not** under `game`) | **NEW** | `Map<person key, { companion: Option<String>, accessories: Vec<String> }>`, `{}`; keys as in `looks` | A, B, C | Customising, not game: must survive Off. `looks` stays a plain map (changing its type would break old files, `CHARACTER-SYSTEM` rule 5). |
| `decorations` (top level) | **NEW** | `Map<slot, { kind, character }>`, `{}` | A, B, C | Placed decorations; shape depends on Agent 02/01's slots. |
| `game.unlocked` | **NEW** | `Map<extra id, unix ms>`, `{}` | B, C | Stored so a later rebalance never takes an extra away. On load, extras whose condition is already in `milestones` are added (silently), so achievements earned before this ships count. |
| `game.openAll` | **NEW** | `bool`, `false` | B | The one-way "Open the whole wardrobe". |
| `game.discovered` | **NEW** | `Vec<discovery id>`, `[]` | B (discovery) | One-time campus finds. |
| `game.picks` | **NEW** | `u32`, `0` | C only | Picks earned minus spent. |
| provenance | no (pack data) | `original` / `imported` per collection | all | Agent 02's collection format, not saved state. |
| starter set, conditions, catalogue | no (code) | fixed lists, frontend catalogue matched by a backend list, like `FIRSTS` | all | |

Validation stays in the backend: `set_outfit(person, companion, accessories)` accepts only known
ids that are available (starter, unlocked or `openAll`) and a bounded number of accessories;
`game_event("discover", id)` checks a fixed list and is a no-op in Off mode.

### Events used

Only events that already exist or are campus-only: Firsts and Tour (`game.milestones`, `game.tour`),
`visit`, E beside staff and props (new `discover`), and the user choosing a companion or accessory
(new `set_outfit`, which can also award a customising First in option A). **Not used**: hires,
agent count, finished tasks, tool calls, usage, approval speed.

### What could go wrong

- **Overlays on imported art**: the user's figures vary in shape; accessories need anchor points
  per character or per pack **(Agent 02)**. If that's hard, ship companions first (no anchoring) and
  accessories later.
- **Clutter**: many agents with companions could crowd the campus. Mitigated by never handing them
  out automatically; Agent 01 to check, possibly a cap or hiding companions at the widest zoom.
- **A lock that feels like a nag**: dimmed extras in the gallery could read as "go play". Mitigated
  by plain conditions, no counters, nothing shown in Off mode, and the one-way open button.
- **Art supply**: B feels thin until there are enough extras; build order below.
- **Licensed collections**: SKZOO/BT21 characters are imported like any pack, so they are never
  earnable or lockable, and no extra is designed after them.

### Suggested build order (if B is approved)

1. Provenance chips and collection groups in the gallery, and the Book's Collection section (no
   unlocks): useful in every option.
2. `outfits` and companions (starter set), no unlocks yet.
3. `game.unlocked` and `openAll`, extras tied to Tour and Open house.
4. Accessories, once Agent 02's overlay anchoring exists.
5. Campus discovery, if wanted.

### Questions for the Product Owner (Phase 3)

1. Option A, B (recommended) or C?
2. Should original IDOLVERSE characters always be available too (recommended), or could some be met
   on campus?
3. Campus discovery: yes or no; and should discoveries also be Firsts?
4. Companions and accessories for agents and the chief of staff as well as your avatar (set by you)?
5. Companions in Summer's dream house: hidden (recommended) or shown?
6. The "Open the whole wardrobe" button: keep it, and where (Book, Settings, both)?

## Out of bounds (and why)

- **XP or levels for agents**, rewards for hires, finished tasks counted, tool calls, usage or speed
  of approval: each would reward running or spending more (Principle 3).
- **Quests about work** ("hand off 3 tasks today", "clear the inbox"): pressure on real work.
- **Streaks, "ends in" timers, limited-time exclusives, comeback penalties**: Principle 4.
- **Gacha or random drops**, including making the lounge's gacha prop dispense rewards: Principle 5.
- **Game notifications, badges on the dock, or game items on the activity wall**: Principle 6.
- **Locking the user's characters** behind progress: they are the user's own pack.
- **Agents joining activities** (walking to the café, applauding at the stage): agents walking is
  parked (D13); revisit only as a cosmetic Phase 4 proposal.
- **Leaderboards or sharing**: no external services; the fork is public and data stays local.
- **Lookalikes of SKZOO, BT21 or any brand** as companions or decorations; licensed assets only via D21.
