# Spec: Phase 3, third batch: decorations, unlocks, seasons and weather (D41), proposed

**Status: approved 2026-12-16 (D42, D43); 3A in progress.** Consolidated by the Lead Developer from the four proposals:
`phase3-batch3-mechanics.md` (Agent 05), `phase3-batch3-art.md` (Agent 02),
`phase3-batch3-design.md` (Agent 01), `phase3-batch3-technical.md` (Agent 07). Where they disagree,
this file says which way and why. Original art only; no external services; no new dependencies.

## Split

- **3A: decorations and unlocks** (+ a data-safety fix, below). Build first.
- **3B: seasons and weather.** Mostly art plus a per-frame cost that needs measuring. Meteorological
  winter (northern) / summer (southern) runs to the end of February, and nothing seasonal is
  "limited", so there's no rush for the 15 Dec – 7 Jan window.

## 3A. Decorations and unlocks

### Outcome

- About ten **decoration spots** on the four campus themes. Each is an existing decorative prop's
  footprint (plants, plush, lightstick, flower boxes, the two café fan-corner standees) and shows
  that prop until you choose something else, so **the campus looks exactly the same until you
  decorate**, and walking routes can't change (Agent 07; chosen over Agent 01's new empty spots,
  which would need always-blocking bases and new reachability risk).
- Place, swap or remove by walking up to a spot and pressing **E ("Decorate this spot")**, or from
  **Characters → Places** in the gallery (keyboard-friendly). One picker: "As it was" (the spot's
  default), original decorations, "A character…". Each original item stands in one spot at a time;
  choosing it elsewhere moves it, and the card says so first.
- **Any character can be a decoration**, always free (D38): a standee (today's standee code,
  generalised), a framed poster (portrait) or a plush (a half-size copy made in memory). Imported art
  is only cut in memory from sheets the app already loaded; nothing is written or committed.
- **Original decorations**, drawn in code (Agent 02), theme-aware, kept clear of status colours (a
  `statusSafe` test rejects colours near needs-you red, working blue or done green on all themes):
  - Starter, always available (6): star lantern, plush pile, flower planter, balloon bunch,
    lightstick vase, cloud lamp.
  - Earned through campus play only (4), each from an achievement that already exists:

    | Item | Earned by |
    | --- | --- |
    | Mirror ball | first show at the lounge karaoke (`tour-fan-meeting`) |
    | Gold record display | first show in a vocal booth (`tour-recording`) |
    | Terrace fountain | Open house: stepped into all seven areas |
    | World-tour banner | World tour: all five stops in all four cities |

    Never from work (Debut, tasks, rooms). Already-earned achievements unlock their item silently on
    first launch; a new unlock adds a line to the achievement's own toast (no extra toast).
  - Unearned items show faded with "☆ Earn it: …" at full contrast, no padlock.
  - **Open everything**: one-way, with a confirmation ("Keep earning" focused first), in the Agency
    Book and in Settings; covers future items too.
- **Game Off**: what's placed stays placed, earned items stay choosable, nothing new is earned,
  unearned items aren't listed. **Quiet**: as On, without toasts.
- **Summer's dream house**: no decorations (looks are hidden there already).
- Dropped on purpose: the "ON AIR" sign (a red neon light reads as needs-you). Wall spots and the
  other art-proposal items (neon heart, polaroid string, neon moon) wait for a later batch.

### Data (additive, `#[serde(default)]`, each field lenient so a damaged entry costs only itself)

| What | Where |
| --- | --- |
| What stands in each spot | `wardrobe.decor`: `item:<id>`, `standee:<charId>`, `poster:<charId>`, `plush:<charId>`, `person:@you`/`@cos`; no entry = the spot's default |
| Items earned (only grows) | `game.unlocked` |
| Open everything | `game.openAll` (and `Game` keeps unknown fields from now on) |

Commands `set_decor` and `open_all_extras`, validated in the backend; a shared catalogue
`src/game/extras.json` read by both Rust and TypeScript. Spot ids are checked for format only
(`[a-z0-9-]{1,32}`, at most 32 entries); the frontend ignores ids it doesn't know.

### Data-safety fix (pre-existing problem, found by Agent 07)

Today, if `office.json` can't be read in full (one damaged field in the game section is enough), the
app silently starts from defaults and the next save **overwrites the whole office**: rooms, looks,
names, game progress (`office.rs:524`). Fix in 3A: make the `game` field lenient like `wardrobe`, and
if the file still fails to parse, copy it to `office.json.bad-<time>` before anything saves over it.

## 3B. Seasons and weather

- **Seasons** follow your hemisphere: Settings → Hemisphere, **Automatic** from the Mac's time zone
  (offline; Australia → southern), or Northern/Southern. December is summer for you.
- **Events** keep fixed dates in both hemispheres (Agent 05): Year-End Awards (15 Dec – 7 Jan), Fan
  Love Week (8–21 Feb), Campus Festival (15–31 May), Costume Party (24 Oct – 7 Nov). The Awards look
  is fairy lights, a wreath on lamp posts, an "AWARDS" banner over the stage and a carpet into the
  lobby in the theme's accent with gold rope (not status red). **Snow only comes from winter weather**,
  never from an event.
- **Seasonal looks**: baked into the ground layer once per season change (no per-frame cost): blossom
  in spring, warm leaves in autumn, snow caps and drifts in winter; paths always swept clear.
- **Weather**: made up locally from the date (no service, no location), one kind per day, mostly
  clear: cloudy, soft rain (spring/autumn, never more than two days running), petals, leaves, snow
  (winter only), sun shafts or fireflies (Midnight), a rare shooting star. No storms, lightning or
  mist.
- Outdoors only, drawn under every name tag, badge, emote and sign; no tint over the map. At most
  150 particles (Full), moving at the existing quiet 4 redraws a second (art designed for that), so an idle
  campus costs no more; acceptance: idle CPU of the installed app rises by at most about one point.
- **Reduce Motion**: a still frame, half density. **Summer's dream house**: none.
- **Settings → Seasons and weather** (after Theme): Seasonal looks On/Off, Weather Off/Gentle/Full
  (Gentle ≤ 60 particles, Full ≤ 150, half density at the whole-campus zoom; D42), Hemisphere.
  Defaults: On, Gentle, Automatic. Independent of the game switch.
- **Seasonal decoration items** (snow globe, trophy display, garland, …) arrive the first time the
  app is open during their event, stay for good, placeable all year; included in Open everything. They arrive in every game mode,
  Off included, and silently, with no toast (D44).
  Built in 3B with the season logic.

## Decisions (Lead Developer's recommendation in bold)

| # | Decision | Recommendation |
| --- | --- | --- |
| B3-1 | Split | **Decided (D42): 3A decorations + unlocks, then 3B seasons + weather** |
| B3-2 | Where decorations go | **Decided (D42): existing decorative spots, defaulting to what's there** |
| B3-3 | Data-safety fix in 3A | **Decided (D42): yes** (lenient game field + backup of an unreadable file) |
| B3-4 | Weather setting | **Decided (D42): Off/Gentle/Full**, default Gentle |
| B3-5 | Earned items and conditions | **The four above** |
| B3-6 | Game Off | **Placed stays placed; earned stays choosable; nothing new earned** |
| B3-7 | Open everything | **One-way, in the Book and Settings, covers future items** |
| B3-8 | Hemisphere | **Automatic from the time zone, with a setting** |
| B3-9 | Real-world weather | **No** (would need an online service and your location) |
| B3-10 | Summer's dream house | **No decorations, seasons or weather** |
| B3-11 | Events | **The four above, fixed dates** |

## Files and owners (3A)

- Agent 04: `src-tauri/src/office.rs`, `game.rs`, `lib.rs`, `src/api.ts` wrappers; Rust tests.
- Agent 03: `src/game/extras.json`, new `src/campus/decor.ts`, `src/office/world.ts`, `src/ui/**`,
  `src/office/preview.ts`, `src/App.tsx`; by assignment `src/campus/layout.ts`.
- Agent 02: new `src/campus/decor-art.ts` (assigned), `docs/CHARACTER-SYSTEM.md`.
- Agent 05: fold the approved rules into `docs/GAME-MECHANICS.md`. Agent 01: picker and spot review.
- Agent 06: tests (spots match blocking footprints and leave the nav grid identical; unlocks only
  grow; open-all one-way; `set_decor` validation; lenient load and backup; `statusSafe`).
- Then `architect-reviewer` review and `qa-engineer` testing, as usual.
