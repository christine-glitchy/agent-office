# Spec: game switch, Agency Firsts and Concert Tour

Approved 2026-12-15 (D29, D30). Owner: Lead Developer. This is the contract between the backend,
frontend and art work; change it only through the Lead Developer.

## Behaviour

- **Mode** (Settings → "Agency game"): `on` (default) / `quiet` (earned, but no toasts) / `off`
  (nothing earned, Book and perform hints hidden, lobby trophy cases look as they did before the
  game; saved progress kept).
- **Agency Firsts** (one-time, never lost):

| id | Name | Earned by |
| --- | --- | --- |
| `debut` | Debut | first task handed off (`delegate`) |
| `fan-letter` | Fan letter | first brief read (`mark_seen`) |
| `q-and-a` | Q&A | first question answered (`answer_ask`, `answer_request` or `choose_route`) |
| `new-studio` | New studio | first room added (`add_room`) |
| `full-line-up` | Full line-up | a studio in all four department buildings (reported by the frontend, `lineup`) |
| `makeover` | Makeover | first look chosen (`set_look`) |
| `concept-change` | Concept change | first change of theme (`set_theme` to a different theme) |
| `open-house` | Open house | stepped into all seven campus areas (reported by the frontend, `visit`) |

- **Concert Tour.** Five stops, each a "perform" interaction (E) at a venue on the campus. Stops can
  be played in any order; each campus theme is a city.

| stop | Name | Venue (prop kind) | Building |
| --- | --- | --- | --- |
| `rehearsal` | Rehearsal | `choreo-screen` (rehearsal room) | Performance Centre |
| `recording` | Recording session | `vocal-booth` (either) | Sound Lab |
| `fan-meeting` | Fan meeting | `karaoke` | Artist Lounge |
| `showcase` | Pop-up showcase | the fan corner `standee`s | Comeback Café |
| `finale` | Finale | `stage` | Dreamscape |

  Tour achievements: `tour-<stop>` (first performance at that stop, any city), `sold-out` (all five
  stops in one city), `world-tour` (all five stops in all four cities: DREAM, PINK VENOM, EUPHORIA,
  MIDNIGHT). Summer has no campus, so no tour there.

- **First launch** (`game.welcomed` false): award silently what's already true (`new-studio` if any
  room exists, `concept-change` if a theme is saved and isn't the
  default `dream`), then set `welcomed`. Not while the mode is `off` (it waits). `makeover` only
  comes from choosing a look, since looks are also handed out automatically.
- Review changes (2026-12-15, Lead Developer): the toast baseline waits for `connected` and
  `game.welcomed`; E doesn't start a show while a dialog is open.
- **Toasts**: one quiet toast per newly earned achievement, only in `on` mode, **held back while
  anyone needs the user** (any agent `needs_you` or `waiting`, or a chief-of-staff request `asking`)
  and shown once that clears. Achievements already earned when the app opens never toast.
- **Performing**: E at a stop (in `on` or `quiet` mode, campus themes only) plays a short show
  (~5 s): the avatar faces the audience and waves, spotlights and music notes. Walking away or Esc
  ends it; N, ⌘K and every other key keep working; under Reduce Motion it's a still pose and glow.
  The `perform` event is sent when the show starts.

## Data (`office.json`, backward compatible)

```rust
#[serde(default)] pub game: Game,   // new Persisted field

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Game {
    pub mode: GameMode,                          // "on" | "quiet" | "off", default "on"
    pub milestones: BTreeMap<String, i64>,       // id -> unix ms earned
    pub tour: BTreeMap<String, Vec<String>>,     // theme id -> stops performed there
    pub visited: Vec<String>,                    // campus areas stepped into
    pub welcomed: bool,
}
```

## Backend API

- Snapshot gains `game: GameView` (camelCase): `{ mode, milestones, tour, visited }`.
- `set_game_mode(mode: String)`: accepts `on`, `quiet`, `off`; otherwise an error.
- `game_event(kind: String, detail: String) -> GameView`: validated against fixed lists; unknown
  kinds or details are an error; in `off` mode a no-op that returns the view.
  - `visit` + one of `lobby`, `performance`, `sound`, `styling`, `lounge`, `cafe`, `dreamscape`.
  - `perform` + one of the five stops; the city is the saved theme (none → `dream`); refused for
    `summer` or any non-campus theme.
  - `lineup` + `""`: awards `full-line-up`.
- Existing commands award their Firsts (table above) after they succeed, unless mode is `off`.
- Saves through the existing save path.

## Frontend

- `src/api.ts`: `GameMode`, `GameView`, `Snapshot.game`, `api.setGameMode`, `api.gameEvent`;
  the achievement catalogue (ids, names, how to earn) lives in `src/game/achievements.ts`.
- **Agency Book** (key **J**; also E at either lobby trophy case): two sections, Agency Firsts and
  Concert Tour (a city × stop grid for the four campus themes). Earned items show their date; others
  say how to earn them in plain words. Hidden in `off` mode.
- **Trophy cases** in the lobby fill as achievements are earned (one case for Firsts, one for the
  Tour); empty in `off` mode.
- **Settings**: "Agency game" section with On / Quiet / Off.
- **Preview** (`preview.ts`): mock `game` in the snapshot and both commands.

## Art (`src/campus/art.ts`)

- `trophyCaseArt(set: "firsts" | "tour", filled: number): HTMLCanvasElement`: the existing
  trophy-case sprite's size, with `filled` trophies on its shelves (8 slots for Firsts, 7 for the
  Tour: cups for Firsts, little mics/records for the Tour), empty slots as plain shelf. Cached.
- `spotlightBeam(): HTMLCanvasElement` (a soft translucent cone, ~2×4 tiles) and
  `musicNote(i: 0 | 1 | 2): HTMLCanvasElement` (tiny notes, palette colours).
- `tourMark(): HTMLCanvasElement`: a small star mark on the floor in front of a stop not yet
  performed in the current city (on mode only).

## Tests

- Rust: old `office.json` without `game` loads; each command awards its First once; `off` awards
  nothing; validation rejects unknown kinds/details/themes; `sold-out` and `world-tour` logic;
  first-launch welcome.
- Frontend: toast hold-back (pure function); catalogue ids match the backend's lists; the five stops
  can be reached and performed on every campus (reachability of the perform spots).
