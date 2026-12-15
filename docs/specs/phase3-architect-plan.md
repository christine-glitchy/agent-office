# Phase 3 technical plan: collections, roles, wardrobe, animation, names

Agent 07 (Technical Architect). 2026-12-16, at `529fac8` (branch `idolverse`). Design review only:
no repo file was changed. Companion proposals: Agent 02 (`docs/CHARACTER-SYSTEM.md`), Agent 05
(`docs/GAME-MECHANICS.md`). Nothing here is approved; decisions for the Product Owner are in §10.

## 0. What exists today (verified in code)

| Piece | Where | Facts that constrain Phase 3 |
| --- | --- | --- |
| Pack loading | `src/characters/registry.ts:26-27` | **Build-time**: `import.meta.glob("./pack/characters.json")` and `./pack/sheet.png?url`. Exactly one pack. Without it, `CHARACTERS = []` and everyone is drawn. |
| Pack in the build | `dist/assets/sheet-*.png` (verified present) | `npm run build` copies the sheet into `dist/`; Tauri embeds `dist/` into the app binary. **Every installed IDOLVERSE.app contains the imported art.** The JSON (names, rects) is inlined into the JS chunk. |
| Pack format | `src/characters/pack/characters.json` | `{collection, height, characters: [{id, name, body[x,y,w,h], portrait[x,y,w,h]}]}`; 33 characters, ids `s01`…`s33`, collection "IDOLVERSE Crew", height 40, atlas 216×360. No provenance field. |
| Importer | `scripts/import-characters.py` | Ids are **sheet order** (`s{i+1:02d}`) and names `Idol NN`. Re-importing a sheet whose figures are found in a different order (or with one added/removed) **renumbers everyone**, silently changing saved looks. Always overwrites `pack/`; no per-collection folders. |
| Frames | `registry.ts:spriteFrames` | 20 canvases per character (down/up/left/right × 3, sit × 2, wave × 2), outlined in `P.outline`; cache key `${P.outline}:${id}`, **never pruned** (grows per theme visited). Portrait data-URL cache by id. |
| Looks | `looks.ts`, `office.rs:Persisted.looks` | `HashMap<String,String>`: person key (`@you`, `@cos`, `@staff:<id>`, agent name) → character id or `drawn`. Unknown id ⇒ drawn (not reassigned, because `handOut` skips keys already saved). `set_look` / `assign_looks` don't validate ids (good: the backend never needs to know packs). |
| Hand-out | `App.tsx:73-86`, `looks.ts:handOut` | Runs once packs are ready; `hash(key) % ids.length` over **all** character ids. Adding characters changes where *new* people land; saved looks are untouched. |
| World caches | `world.ts:156-169, 669-711` | `helperFrames` map keyed by look id, pruned per snapshot; player/resident frames swapped when `lookId` changes; `STANDEE_EDGES` WeakMap; theme change clears and rebuilds. Draw list is rebuilt every frame (closures per person). |
| Gallery | `src/ui/CharacterGallery.tsx:104-112` | One flat grid; `spriteFull(c)` does `cut()` + `toDataURL()` **for every card on every render**, and the dialog re-renders on every snapshot (~1 s). 33 cards today; with several collections this becomes hundreds of PNG encodes per second while the gallery is open. |
| CSP | `tauri.conf.json` | `img-src 'self' data:`; capabilities `core:default`, `core:window:allow-start-dragging`, `dialog:allow-open`. A custom `screen:` scheme exists (path-checked, `screens.rs:resolve`). |
| Game data | `game.rs:Game`, GAME-MECHANICS P5 | Agent 05 proposes `game.unlocked`, `game.decor`, `game.wardrobe`, `game.companions` (person keys as in `looks`). Overlaps Phase 3's wardrobe/companions: one owner must be chosen (§2.4). |

## 1. Goals and non-goals

Goals: several local collections labelled **original** or **imported**; ids stable across re-imports;
three roles (avatar, companion, decoration); accessory overlays; richer animation states and
expressions (optional per character, derived when missing); editable names; SKZOO/BT21 official
assets supported as imported collections that never enter git or a shareable build.

Non-goals: drawing or shipping any copyrighted art; network fetches; changing what an agent *does*
(D25); changing any existing `office.json` key or value.

## 2. Data model

### 2.1 Collection manifest (`collection.json`, schema 2)

One folder per collection; the folder name is the collection id (`[a-z0-9-]{1,32}`).

```jsonc
{
  "schema": 2,
  "id": "crew",                    // = folder name; never changes
  "name": "IDOLVERSE Crew",        // shown in the gallery
  "provenance": "imported",        // "original" | "imported" (required; loader rejects others)
  "source": "Own sprite sheet",    // free text, shown on hover; for licensed sets, the licence note
  "height": 40,
  "sheets": ["sheet.png"],         // one or more atlases in the folder; rects say which (index)
  "characters": [
    {
      "id": "s01",                 // local id, stable (see 2.3)
      "name": "Idol 01",
      "roles": ["avatar", "decoration"],   // optional; default by provenance, see §4
      "body": [0, 0, 23, 40],              // required: the standing pose (sheet 0)
      "portrait": [0, 40, 32, 32],         // required
      "small": [..],               // optional: a companion-size cut (e.g. 20 px tall)
      "anchors": { "head": [11, 2, 18] },  // optional: head-top centre x, y and head width, for overlays
      "frames": {                  // optional: richer animation; any missing key is derived as today
        "walk-down": [[..],[..],[..]], "walk-up": [..], "walk-side": [..],
        "sit": [..], "wave": [..],
        "expr-happy": [..], "expr-focus": [..], "expr-surprised": [..], "expr-sleepy": [..]
      },
      "retired": false             // kept so the id is never reused
    }
  ]
}
```

Validation (frontend, pure function, unit tested): schema/provenance present; ids unique within the
collection; every rect inside its sheet; sizes capped (character ≤ 96×96, sheet ≤ 4096×4096, ≤ 300
characters, ≤ 16 frames per state). An invalid character is skipped with a console warning; an
invalid collection is skipped whole. **A broken collection never blocks the office from opening**
(today's `img.onerror → done()` rule, kept).

### 2.2 Global character ids and the existing `looks`

- Global id = `<collection>:<local>` (e.g. `bt21:c03`, `crew-2:s07`). The colon cannot appear in a
  collection id, so parsing is unambiguous.
- **Legacy compatibility**: the collection migrated from today's pack is marked `"legacy": true` in
  its manifest and its characters are *also* registered under their bare ids (`s01`…`s33`). Saved
  looks (`"@you": "s01"`) therefore resolve with no rewrite of `office.json`. New selections of a
  legacy character may store either form; recommend storing the bare id for legacy characters so an
  older build reading the same `office.json` still shows them (rollback safety).
- At most one collection may be legacy (the loader takes the first by folder name and warns).
- `DRAWN = "drawn"` unchanged. Unknown ids keep meaning "drawn, not reassigned", which is exactly
  what we want when a collection folder is temporarily absent: looks come back when it returns.
- `registry.ts` replaces `CHARACTERS.find` with a `Map<string, Character>` (lookups happen per
  snapshot for every person and helper).

### 2.3 Stable ids across re-imports (importer change)

The importer becomes collection-aware: `import-characters.py sheet.png --collection bt21 --name
"BT21" --provenance imported [--height 40] [--small 20]`. When `collection.json` already exists:

1. Compute a signature for each newly cut figure: the downscaled body's RGBA bytes, hashed
   (exact match), plus a 16×16 greyscale thumbnail (near match).
2. Match against existing characters: exact hash first, then nearest thumbnail under a threshold,
   one-to-one. Matched figures **keep id and name** (and any `anchors`).
3. Unmatched new figures get the next unused number (never a retired one). Existing characters with
   no match are kept as `retired: true` (hidden from the gallery, still resolvable, so anyone wearing
   one keeps it until they choose another).
4. Print a table of kept / new / retired before writing; `--dry-run` writes nothing. Writes are
   atomic (temp file + rename), and the previous manifest is kept as `collection.json.bak`.

Signatures are stored in the manifest (`"sig": "..."`) so matching doesn't need the old sheet.
Without them (today's pack), the first re-import falls back to comparing against the old sheet's
cells, which the migration step records.

### 2.4 Saved state (all additive, `#[serde(default)]`)

`Persisted` gets **one** new field, keeping Phase 3 state together and out of `game` so that game
mode Off never hides how people are dressed:

```rust
#[serde(default)]
pub wardrobe: Wardrobe,

#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default, rename_all = "camelCase")]
pub struct Wardrobe {
    /// Accessory ids each person wears, by look key ("@you", "@cos", "@staff:…", agent name).
    pub accessories: HashMap<String, Vec<String>>,
    /// The companion following each person: a global character id or an original companion id.
    pub companions: HashMap<String, String>,
    /// What stands in each campus decoration slot: slot id → character id or decoration id.
    pub decor: HashMap<String, String>,
    /// Names you gave characters, by global id; overrides the manifest's name.
    pub names: HashMap<String, String>,
    /// Collections you've hidden from the gallery and hand-out (they stay on disk).
    pub hidden_collections: Vec<String>,
}
```

- `looks` stays exactly as is: avatar = `looks`. No rename, no move.
- Names live in `office.json`, not in the manifest, so a re-import never clobbers a name you chose
  and the app never writes into the pack folder.
- Agent 05's `game.wardrobe/companions/decor` should **not** also be added; `game.unlocked` (what may
  be chosen) stays in `game`. The rule: *game decides what's available, wardrobe records what's
  worn.* With game Off, everything not gated by the game (all imported characters, base accessories)
  stays choosable; previously-unlocked items stay worn. Needs agreement with Agent 05 (§10, D-5).
- New commands, each validating input like `set_look`: `set_accessories(who, ids)`,
  `set_companion(who, id|"")`, `set_decor(slot, id|"")`, `rename_character(id, name)` (trim, ≤ 40
  chars, empty = back to the manifest's), `set_collection_hidden(id, bool)`. Snapshot gets
  `wardrobe` alongside `looks`. A Rust test parses an `office.json` without `wardrobe` and one with
  unknown future keys.
- Renaming an *agent* doesn't exist today (names are fixed), so person keys stay stable; looks and
  wardrobe are keyed identically and can be cleaned together if that ever changes.

## 3. Discovery and loading

### Options

| | A. Build-time, per-collection folders (`src/characters/pack/<id>/`) | B. Runtime from the app data folder (`~/Library/Application Support/com.raghav.agentoffice/characters/<id>/`) | C. Runtime via a custom `pack:` URI scheme or Tauri asset protocol |
| --- | --- | --- | --- |
| Change size | Small: widen the two globs | Medium: one Rust command + async registry | Medium |
| Re-import / add collection | Needs a rebuild and reinstall | Restart the app or press "Reload collections" | Same as B |
| Art inside the installed `.app` | **Yes** (embedded in the binary) | **No** | No |
| Art reachable by git | Git-ignored folder inside the repo (one `git add -f` or ignore-rule edit away) | Outside the repo entirely | Outside |
| Security surface | None new | One read-only, path-checked command; images returned as `data:` URLs, so **no CSP change** and no canvas tainting | Needs `img-src pack:` (CSP widening) and CORS headers, or canvas `toDataURL` (portraits, gallery) throws on tainted images |
| Browser preview | Works (Vite serves it) | Preview mock must supply packs (see below) | Same as B |

**Recommendation: B**, with a dev-only fallback.

- Rust: `character_packs() -> Vec<PackFiles>` reads `<app_data>/characters/*/collection.json` and
  the sheets it lists; returns `{folder, manifest: serde_json::Value, sheets: Vec<String /* data:image/png;base64 */>}`.
  Path rules as `screens.rs:resolve`: canonicalise and require the result under the characters root
  (refuse symlinks out), only `collection.json` and `*.png` named in it, size caps (manifest 1 MB,
  sheet 8 MB, 32 MB total per call); the PNG signature is checked before encoding. Read on demand
  only (startup and "Reload"), **never in the 1 s snapshot**. Base64 adds ~33%: today's 141 KB sheet
  is ~190 KB once, which is nothing; the IPC cost is one-off.
- Frontend: `registry.ts` builds `COLLECTIONS`/`CHARACTERS` from that response (pure parser, tested)
  instead of `import.meta.glob`; `charactersReady` becomes "packs fetched and decoded" (same contract
  the App already waits on). Images are `new Image()` from data URLs: same-origin, so `toDataURL`
  keeps working.
- Importer default output becomes the app data folder (`--out` to override; it prints where it
  wrote). The importer writes there as the Product Owner's own action; specialists never do
  (CLAUDE.md: they don't touch the app data folder).
- Dev/preview: `src/office/preview.ts` (dev-only entry, not built into `dist`) answers
  `character_packs` from `src/characters/pack/` via its own `import.meta.glob`, so the preview still
  shows real characters on this Mac and nothing in the production entry references the pack folder.
  **Must verify** after the change that `dist/` no longer contains any `sheet-*.png` (add this to
  QA's checklist; see §8).
- Option for a single release-safe build: nothing extra is needed under B, because the bundle never
  contains imported art.

### Migration from today's single pack

1. On first start of the new build, if `<app_data>/characters/` doesn't exist and the legacy files
   are present in the dev fallback, nothing happens automatically in the app (the app can't see the
   repo). Instead, a one-shot script `scripts/import-characters.py --migrate` (run by the Product
   Owner) copies `src/characters/pack/{sheet.png,characters.json}` to
   `<app_data>/characters/crew/` and writes `collection.json` (schema 2, `legacy: true`,
   `provenance: "imported"`, ids and names unchanged, signatures computed from the sheet).
2. Until that is run, the installed app shows everyone drawn but **keeps** their saved looks (unknown
   id ⇒ drawn, not reassigned), so running the migration later restores everything. The gallery's
   empty state says how. (Considered and rejected: the build copying the legacy pack in
   automatically, which couples the build to the art again.)
3. Rollback: an older build reads the same `office.json` and ignores the new `wardrobe` key
   (`Persisted` has container-level `#[serde(default)]` and no `deny_unknown_fields`,
   `office.rs:62-63`). Legacy looks stay stored as bare ids, so an old build with its embedded pack
   still shows them.

## 4. Roles

- **Avatar**: as today (`looks`). Any character whose roles include `avatar` (default for every
  character).
- **Companion**: a small figure following its owner. Sources: (a) original companions drawn in code
  by Agent 02 (`art.ts`, like `figureFrames`, ≈16 px tall), (b) imported characters that have a
  `small` cut. Imported characters without one are not offered as companions (nearest-neighbour
  halving of a 40 px sprite looks poor; the importer's `--small 20` makes a proper cut with the same
  `shrink()`). Default roles for imported: `["avatar","decoration"]`, plus `"companion"` when `small`
  exists.
- **Decoration**: a character in a decoration slot: the existing standee code generalised from
  "you/cos" to "any character id" (`world.ts:standee`), plus original decorations from Agent 02.
  Slots are fixed points in `campus/layout.ts` (non-blocking, like today's standees), so nav and
  reachability are unchanged; `layout.test.ts` gains "every decor slot is non-blocking and not on a
  door, desk, helper spot or path end".

Companion behaviour (cosmetic, D25): the owner's `Walker` records its position into a small ring
buffer (e.g. 32 samples); the companion draws at the sample ~0.6 s behind, facing the owner's
direction, with a 1 px bob. No pathfinding, no nav grid use, O(1) per frame. When the owner is
seated, the companion rests at a fixed per-desk spot (beside the chair on the side away from
`HELPER_SPOTS[0]`; tests assert it never overlaps helper spots or blocks a door). Under Reduce
Motion: no bob, and it snaps instead of trailing. In Summer (dogs) companions are hidden, like pack
looks. Scope recommendation: your avatar first, agents later (D-4).

## 5. Wardrobe (accessory overlays)

- Accessories are **original** art only (Agent 02), drawn in code or as small committed PNGs; never
  from imported packs.
- Each accessory declares an anchor (`head-top`, `face`, `hand`) and is drawn relative to the
  character's anchor. Anchors: manifest `anchors.head` when present, else derived once at load from
  the body's alpha (top opaque row, and the width of the top 25% of rows). Drawn figures have known
  anchors in `art.ts`.
- **Baked, not drawn per frame**: the accessory is composited into each frame when the frames are
  built (before the outline, so the outline wraps hat and head together; mirrored frames draw the
  accessory before mirroring; sit frames offset by the seated shift). Cache key becomes
  `${P.outline}:${charId}:${accessories.sort().join("+")}`, and `lookId()` includes the accessories so
  the existing "look changed ⇒ swap frames" paths in `world.ts` handle it with no new logic.
- Max 3 accessories per person (one per anchor), so combinations stay bounded.

## 6. Richer animation and expressions

- `Frames` stays `Record<string, HTMLCanvasElement>`. New optional keys: `down-0@happy` style for
  expressions, and real walk/sit/wave frames from the manifest replacing the derived ones key for
  key. Missing ⇒ today's derivation, so every existing pack keeps working.
- Expression is chosen from the agent's state (cosmetic): `working` → focus, `needs_you`/`waiting` →
  surprised, `done` → happy, `idle` → sleepy (after a while). `Walker.image()` gets an `expr`
  argument and falls back to the plain key. Drawn figures can get expressions from Agent 02 in
  `art.ts` (face pixels only).
- Importer: richer packs need a layout convention (one character per row, columns = poses in a fixed
  order) or a sidecar `poses.json`; recommend the sidecar (explicit, no guessing). Phase 3 can ship
  the loader support first and the importer support when a real richer sheet exists.

## 7. Performance and memory budget

Per frame (must stay small; the world redraws every animation frame):

| Item | Cost today | Added | Budget |
| --- | --- | --- | --- |
| People | 1 `drawImage` each + shadow rects | Overlays: **0** (baked) | unchanged |
| Companions | – | 1 `drawImage` + ring-buffer read each | ≤ 1 per person shown; target ≤ 40 on screen; no allocation per frame beyond the existing draw-list closure |
| Expressions | – | a string key lookup | no canvas work per frame |
| Decorations | standees: 2–3 `drawImage` | same per slot | ≤ 12 slots per campus |

Memory (decoded RGBA; one outlined 25×43 frame ≈ 4.3 KB):

- One character's frame set ≈ 20–40 frames ≈ 90–170 KB. Companion set (≈18×19, 12 frames) ≈ 16 KB.
- Sheets: today's atlas ≈ 0.3 MB decoded; a richer collection of 40 characters × 30 frames ≈ 5 MB.
  Cap total decoded sheets at ~64 MB (loader refuses collections beyond it, with a message).
- Frame caches must be **pruned to live keys** (the pattern `helperFrames` already uses): the
  registry's `cache` today is never pruned (`registry.ts:85`), so after visiting five themes with
  accessories it would hold 5 × people × combos. Target steady state: ≤ (people + helpers + staff +
  decor + companions) frame sets, ≈ 60 × 170 KB ≈ 10 MB.
- Gallery: cache `spriteFull` data URLs per character id (like `spritePortrait`), and render
  collections in sections (one collapsed by default when > 60 characters); today it re-encodes every
  card every second while open (should fix, pre-existing, cheap to fix in this phase).
- Hand-out: `helperCharacter` recomputes earlier helpers recursively (O(index² × ids)); with
  HELPERS_SHOWN = 3 and a few hundred ids it is still microseconds, and it's cached per snapshot.
  OK.

## 8. Testing strategy

Frontend (Vitest, pure, no canvas):
- Manifest parser/validator: schema 1 legacy → collection with bare and namespaced ids; schema 2;
  bad rects, duplicate ids, unknown provenance, oversize → skipped with reasons.
- Id resolution: `s01` and `crew:s01` resolve to the same character; unknown id ⇒ drawn and not
  reassigned by `handOut`; hidden collection ⇒ excluded from hand-out but still resolvable for
  people already wearing it; retired characters same.
- Hand-out stability: adding a collection doesn't change any saved look; existing tests kept.
- Look id includes accessories; cache key changes ⇒ frames swapped (pure key test).
- Companion trail: ring-buffer follower given a path → positions lag, never leave the path's tiles.
- `layout.test.ts`: decor slots and companion desk spots non-blocking, not on doors/desks/helper
  spots, every campus mix.
Backend (`cargo test`):
- `Persisted` round trip without `wardrobe`, with it, and with unknown keys; old `looks` untouched.
- `character_packs` path safety: `..`, absolute paths, symlink out of root, non-PNG, oversize, sheet
  not listed in the manifest → refused (scratch dirs, like `screens.rs` tests).
- New commands' validation (empty who, name length).
Importer (Python, run by the Lead Developer, fixtures generated in the test from coloured
rectangles, i.e. original art): re-import with shuffled order keeps ids; added figure gets a new id;
removed figure retired; `--dry-run` writes nothing.
Build checks (QA, every Phase 3 build): `npm run build` then `ls dist/assets` contains no
`sheet*.png` and `grep -r "Idol 0" dist/` finds nothing; `git status --ignored` shows nothing staged
under any pack folder. Preview screenshots in all five themes with: no packs, legacy pack, two
collections, a broken collection.

## 9. Risks

1. **Imported art in a distributed build (highest).** Today any `.app` built on this Mac embeds the
   pack; with SKZOO/BT21 added, sharing a build would redistribute licensed art. Runtime loading (B)
   removes the risk; staying build-time needs a release rule and a check.
2. **Silent look changes on re-import** (today's importer renumbers by order). Mitigated by §2.3.
3. **Accidental commit.** Pack folder ignored today; under B the art leaves the repo. Keep the ignore
   rule for the dev fallback; optionally extend `team-guard.py` to refuse `git add` of `*.png` under
   `src/characters/pack/` even with `-f`.
4. **Parallel docs overlap.** Agent 05's `game.wardrobe/companions/decor` vs this plan's `wardrobe`.
   Two sources of truth would drift; one must be chosen before implementation.
5. **`world.ts` size** (1,748 lines). Companions and decor add more; recommend a `src/office/companions.ts`
   (pure follower + draw helper) and keeping overlay compositing in `src/characters/`, to avoid one
   writer bottleneck.
6. **Async pack loading** changes startup: a slow or failing `character_packs` must time out (e.g.
   3 s) and continue with drawn looks, like today's `onerror`.
7. **Licence terms of official assets** may forbid modification (outlines, cropping, overlays on
   them). The plan lets a collection opt out: manifest `"modify": false` ⇒ no outline, no accessories,
   no derived poses (shown as supplied). Needs the Product Owner's reading of the licence.
8. **Identification.** Gallery labels show only the manifest's names and the user's own names; no
   tooling or agent should infer who a sprite depicts.

## 10. Decisions for the Product Owner

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| D-1 | Where packs load from | A build-time folders in the repo (rebuild per import) · **B runtime from the app data folder** · C custom URI scheme | **B**: imported art never inside the app or the repo; no CSP change; no rebuild to add a collection. Cost: a one-time `--migrate` run. |
| D-2 | Id scheme | Keep order-based ids · **namespaced ids + signature matching on re-import, legacy bare ids kept** | Namespaced + matching. Existing looks keep working unchanged. |
| D-3 | Where custom names live | In the manifest (re-import may overwrite) · **in `office.json` (`wardrobe.names`)** | `office.json`. Default names stay "Idol NN" until you rename. |
| D-4 | Companion scope | **Your avatar only first** · you + chief of staff · everyone incl. agents | Avatar first, then everyone once performance is measured (cheap, but crowded desks). |
| D-5 | Who owns worn wardrobe/companions/decor | In `game` (Agent 05) · **in a new `wardrobe` field; `game.unlocked` only gates availability** | Separate: game Off must not undress anyone. |
| D-6 | Are base accessories/companions free or all unlocks? | All free · **a small free starter set, more unlocked by P5** · all unlocks | Starter set, so Phase 3 is usable before Phase 5. |
| D-7 | May imported characters be companions or decorations? | Avatar only · **yes, when the collection allows (`small` cut; `modify`)** | Yes, gated per collection by its licence. |
| D-8 | Modification of official assets | Treat all imported art the same · **per-collection `modify` flag** | Per collection; you set it when importing, from the licence. |
| D-9 | Order of delivery | **1 collections + ids + loader + gallery sections + names → 2 decorations → 3 companions → 4 wardrobe → 5 richer animation/expressions** | As listed: each step usable alone and the riskiest change (loading) comes first, behind tests. |

## 11. Suggested file ownership for implementation (for the Lead Developer)

- Agent 04 (backend): `office.rs` (`Wardrobe`), `lib.rs` (commands), new `src-tauri/src/packs.rs`
  (`character_packs`, path safety, tests).
- Agent 03 (frontend): `src/characters/registry.ts` (+ new `manifest.ts` parser), `looks.ts`,
  `CharacterGallery.tsx`, `world.ts` (+ new `src/office/companions.ts`), `preview.ts`, `api.ts`.
- Agent 02: original accessories, companions and decorations (`art.ts` / campus art), importer
  `scripts/import-characters.py`, `docs/CHARACTER-SYSTEM.md`.
- Agent 05: `game.rs` (`unlocked` only), `docs/GAME-MECHANICS.md`.
- Agent 06: §8 build checks; Agent 07: review of `packs.rs` path safety and the dist check.
