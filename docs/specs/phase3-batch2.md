# Spec: Phase 3, second batch: life (D39)

Approved 2026-12-16 (part A only; part B deferred). Sources: `docs/CHARACTER-SYSTEM.md` (C-P5 richer animation states, C-P6 expressions
and emotes), `docs/specs/phase3-batch1.md` (format 2). The Product Owner chose "life" over decorations
or companions as batch 2. No saved-data changes, no new dependencies, original art only.

## Outcome

- People standing still on the campus **breathe**: a one-pixel rise and fall every few seconds,
  staggered so a room never moves in step. Everyone gets it, whether they're a pack character or a
  drawn figure.
- Drawn figures **blink** now and then (an eyes-closed frame drawn in code). Pack characters blink
  only if their collection supplies a `blink` pose (part B).
- A tiny **emote** pops above a head for about 2 seconds when something real happens, then goes away.
  It never loops and is never the only sign of a state.
- Under Reduce Motion, nobody breathes or blinks and emotes appear and fade without moving.
- The quiet campus still redraws at its slow tick (4 a second). Breathing and blinking fit that tick,
  so an idle office costs no more than today.

## A. Life from what's already there (always)

### Idle frames (Agent 03 with Agent 02)

- `spriteFrames` (`registry.ts`) and the drawn figures (`personFrames`/`figureFrames` in
  `src/office/art.ts`) add `${dir}-idle` (lifted one pixel, feet fixed, `frameTop` updated) and, for
  drawn figures, `${dir}-blink`. Frames stay bottom-centred, so hit boxes, name tags and speech
  bubbles don't jump.
- `Walker.image` (`world.ts`): standing uses a pure `idleFrame(t, seed)` (new
  `src/characters/expressions.ts`). It returns `-0` most of the time, `-idle` for about 0.8 s every
  4–6 s and `-blink` for one tick every 3–7 s. The seed is per walker, so people are out of step.
  Sitting and waving keep their current two-frame loops.
- The player and the chief of staff behave the same as everyone else. The dream house (Summer) is
  unchanged: looks are hidden there, so idle frames come from the drawn figure the room uses.

### Emotes (Agent 02 art, Agent 03 wiring)

Original 7–9 px sprites in `P`, drawn in code in `src/campus/art.ts`. Each fires once, only on a real
state change from the snapshot, and only when that change happens while the app is open:

| Moment | Emote | Notes |
| --- | --- | --- |
| An agent goes `starting`/`idle`/`done` → `working` (`done` added by D40) | note ♪ | Beside the "…" badge, which stays. |
| An agent goes `working` → `done` | sparkle | Beside the ✓ badge, which stays. |
| An agent has been resting for 10 minutes: `idle`, or `done` and read (D40) | zzz | Once per resting stretch, which starts when it became idle or was read; only with no badge showing. |
| You finish a show at the arch (existing) | heart | Over you. |

- Emotes never fire for `needs_you` or `waiting`. The existing "?" and "!" badges and the red tag
  stay the strongest signal on screen.
- A pure `emoteFor(prev, next, idleFor)` in `expressions.ts` decides which emote fires; `world.ts`
  keeps `{ emote, until }` per person and draws it to the upper right of the head, clear of the
  badge. Agent 01 confirms placement and contrast on all five themes.
- Each emote shows for 2 s as a 3-step pop (grow, hold, fade). Under Reduce Motion it shows still at
  full size and fades out. At most one emote per person; a newer one replaces the older.
- Nothing fires when the app starts or reloads characters, so opening the app doesn't set every agent
  off at once.

## B. Supplied poses and expressions (deferred, D39: not in this batch)

For collections whose art comes with extra drawings (e.g. official assets as one PNG per pose).
The crew pack is a single sheet with front views only, so this changes nothing for it.

- Importer (folder input): optional `<name>.<pose>.png` with poses `walk-1`, `walk-2`, `side`, `back`,
  `sit`, `wave`, `blink` and expressions `happy`, `focused`, `sleepy`, scaled with the standing pose's
  factor and aligned at the feet. They're written into the collection's sheet, with rectangles under
  `poses` and `expressions` in `collection.json` (optional fields; format stays 2, and older builds
  ignore them).
- The manifest parser validates the rectangles like `body`. `spriteFrames` uses a supplied pose in
  place of the derived one. `expressions.ts` maps state to expression (`working`→focused,
  `done`→happy, idle 10 min→sleepy) and swaps the face for 2 s alongside the emote.
- Tests run on generated original fixtures only, never the real pack.

## Files and owners

- Agent 02 (`character-designer`): `src/characters/expressions.ts` (new) and its tests, idle frames in
  `registry.ts`, idle and blink frames in `src/office/art.ts` (assigned for this task), emote sprites
  in `src/campus/art.ts`, `docs/CHARACTER-SYSTEM.md`.
- Agent 03 (`frontend-developer`): `src/office/world.ts` (`Walker.image`, emote state and draw).
- Agent 01: placement, contrast and pacing review on all five themes.
- No backend change.

## Checks

`tsc`, `vitest` (idle schedule, emote rules incl. no emote on first snapshot and never for needs you,
manifest poses for part B), `cargo test`, `npm run build`, Python importer tests (part B). Preview on
every theme, with and without Reduce Motion. Then review by `architect-reviewer` and testing by
`qa-engineer`, as usual.
