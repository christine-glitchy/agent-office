# Game mechanics

Owner: Agent 05 (Game Mechanics Designer). **Nothing here is approved or built.** The proposals below
await the Product Owner's approval, one by one; each approved one is logged in `DECISION-LOG.md`
before any work starts. Drafted 2026-12-15.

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
