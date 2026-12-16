# Phase 3 batch 3: technical plan (Agent 07, proposal)

Proposal for D41, read against the code at `2eb1f3e`. Recorded by the Lead Developer from Agent 07's
report. Not approved; the consolidated spec is `phase3-batch3.md`.

## Facts found in the code that shape the plan

1. **A damaged saved file resets the whole office.** `Office::load` uses
   `serde_json::from_str(&s).unwrap_or_default()` (`office.rs:524`); `Persisted.game` has plain
   `#[serde(default)]`, not `lenient`. One bad typed field anywhere loads defaults, and the next save
   overwrites the user's data. Pre-existing. New fields use `lenient`/`string_map`; back up
   `office.json` when parsing fails, before anything saves over it.
2. **`Game` drops fields it doesn't know** (`game.rs:77`); `Wardrobe` keeps them (`#[serde(flatten)]
   extra`). Going back to an older build would lose `game.unlocked`/`openAll`. Add a flatten `extra`
   to `Game` now.
3. **Today's fan-corner standees are invisible blocking props** (`layout.ts:379-383`, default
   `blocks = true`; drawn over the footprint at `world.ts:1356`). The earlier plan's "non-blocking"
   was wrong.
4. **The two terrace standees are never placed** (`layout.ts:478-479` overlap the photo arch). Nit.
5. The layout is rebuilt every snapshot; the world rebuilds only on `layout.key` change.
6. Prop, extras, sky and character-frame caches key on `currentTheme()`; `P` changes in place.
7. Draw rates: every frame when moving or dirty, 12/s when animated, 4/s when quiet. Reduce Motion is
   read once at World creation (pre-existing).
8. The Rust test `a_wardrobe_keeps_fields_from_a_newer_build` uses `"decor"` as an unknown field; it
   must switch keys once `decor` is typed.

## 1. Saved data (all additive, defaulted, lenient)

| What | Where | Type |
| --- | --- | --- |
| What stands in each slot | `wardrobe.decor` | `HashMap<slot, String>` via `string_map` |
| Items earned (only grows) | `game.unlocked` | `BTreeMap<item, i64>`, lenient |
| Open everything | `game.openAll` | `bool`, lenient |
| Season / weather / hemisphere | `Persisted.scenery` | `{ seasons, weather, hemisphere }`, lenient, flatten `extra` |

Slot values: `item:<id>`, `character:<id>`, `person:@you` / `person:@cos`. Empty or unresolvable shows
the slot's default and is kept. Commands: `set_decor(slot, Option<value>)` (validated: known slot;
available item; character id format only, never locked; max 32), `open_all_extras()` (one-way,
idempotent), `set_scenery(...)`.

## 2. Decoration slots

A slot is the footprint of an existing blocking prop (plants, plush, lightstick, flower boxes, the
fan-corner standees), defaulting to that prop: nothing changes until the user places something and
walkability can't change. Slots on empty tiles would have to always block and show a base. Tests:
slots match blocking footprints, unique, not on doors/desks/plots/tour or staff spots/helper gaps;
any decor leaves tiles, rooms and the nav grid identical. Decor stays out of `layout.key`; a
`decorKey` triggers a refurnish; `applyDecor(look, decor)` swaps prop kinds so items use the
existing prop cache. `standee()` takes any frame image (`character:` via `spriteFrames`).

## 3. Unlocks

Backend is the authority. One shared catalogue `src/game/extras.json` read by Rust (`include_str!`,
tested) and TypeScript. Conditions from campus play only. `Game::grant_unlocks` runs after
`award`/`event` and once at startup (On/Quiet only). Available = starter ∪ unlocked ∪ openAll; nothing
ever removed. Unlock toasts merge with the milestone toast; catch-up unlocks are in the toast baseline.

## 4. Seasons

`seasonAt(date, hemisphere)` in `src/campus/season.ts`: local time, meteorological seasons, south
shifted six months, auto from the `Intl` time zone (offline). No palette changes: floor overlay baked
into `floorLayer(season)`, `kind@season` prop variants, sky tint; layout and nav untouched. A
`sceneKey = theme|season|weather` replaces theme-only cache keys. Campus themes only.

## 5. Weather

Made up locally, no service: `weatherAt(date, 6-hour block, season)` with the existing `hash`/`rng`.
Kinds: clear, cloudy, light rain, snow, petals, leaves; no lightning. `src/office/weather.ts`: particle
positions a pure function of (seed, i, time), one `fillRect` each, outdoors tiles only, under labels
and badges; at most 160 particles; steps at the quiet 4/s (art designed for it). Acceptance: idle CPU
of the installed app rises by at most ~1 point with snow vs clear. Reduce Motion: frozen. Off: zero
cost. Real-world weather needs an online service and location: recommend no.

## 6. Workstreams and split

Agent 04: `office.rs`, `game.rs`, `lib.rs`, `api.ts` wrappers. Agent 03: catalogue, `decor.ts`,
`season.ts`, `weather.ts`, `world.ts`, UI, settings, preview; by assignment `layout.ts`, `office/art.ts`.
Agent 02: `campus/art.ts` (or new `decor-art.ts` / `weather-art.ts`). Agent 06: tests and idle-CPU
check. Suggested split: **3A** unlocks, slots, decorations, character standees; **3B** seasons and
weather. Date-gated seasonal items need a backend date (no date library; `chrono` needs approval) or a
frontend date checked against `now_ms` ±36 h.
