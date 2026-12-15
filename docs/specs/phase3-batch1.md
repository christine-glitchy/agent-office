# Spec: Phase 3, first batch: the character foundation (D38)

Approved 2026-12-16. Sources: `docs/CHARACTER-SYSTEM.md` (C-P1 to C-P4), `docs/specs/phase3-architect-plan.md`
(D-1 to D-3, D-5), `docs/GAME-MECHANICS.md` (Phase 3 option B, for later batches). No new art.

## Outcome

- Imported packs are **no longer built into the app**. The app reads collections at start (and on a
  Reload button) from `~/Library/Application Support/com.raghav.agentoffice/characters/<collection>/`.
  `npm run build` output (`dist/`) contains no pack image or manifest.
- Several collections, each labelled **Original** or **Imported · stays on this Mac**, grouped in the
  gallery.
- Character ids are stable across re-imports. Every existing look in `office.json` keeps working
  unchanged (`s01`–`s33` stay valid).
- The user can rename a character in the gallery.
- The gallery no longer re-encodes every card on every render; the frame cache is trimmed.

## Collection folder format (format 2)

`characters/<id>/collection.json` next to its sheet(s):

```json
{
  "format": 2,
  "id": "crew",                    // folder name; [a-z0-9-]{1,32}
  "name": "IDOLVERSE Crew",
  "provenance": "imported",        // "original" | "imported"; missing = "imported"
  "licence": "…",                  // required when imported (the importer insists); free text
  "source": "…", "imported": "2026-12-16",
  "autoAssign": true,              // may be handed out to people without a look (D-1 decision 1:
                                   // only the migrated legacy pack; new collections default false)
  "legacyIds": true,               // ids are bare (s01) for compatibility; only the migrated pack
  "height": 40,
  "sheet": "sheet.png",
  "characters": [
    { "id": "s01", "name": "Idol 01", "body": [x, y, w, h], "portrait": [x, y, w, h],
      "sig": "…", "retired": false }
  ]
}
```

- Full id: `<collection>:<id>`, except a `legacyIds` collection, whose ids are also bare. Lookups accept
  both forms for it. A saved id that doesn't resolve shows the person drawn and is **not** replaced
  (today's behaviour), so looks return if the folder comes back.
- `retired` characters stay resolvable (people wearing them keep them) but aren't offered or handed out.

## Workstreams and owners (one writer per file)

| Owner | Work | Files |
| --- | --- | --- |
| Agent 04 (backend) | `character_packs` command; names saved data | new `src-tauri/src/packs.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/office.rs`, `src/api.ts` (the two command wrappers only) |
| Agent 02 (characters) | Importer v2 and its tests | `scripts/import-characters.py`, new `scripts/test_import_characters.py`, `docs/CHARACTER-SYSTEM.md` |
| Agent 03 (frontend) | Runtime loading, ids, gallery, rename UI, perf | `src/characters/*.ts`, `src/characters/characters.css`, `src/ui/CharacterGallery.tsx`, `src/office/preview.ts`, `src/office/world.ts` (only if needed), `src/App.tsx` |

### Backend (Agent 04)

- `character_packs() -> Vec<Pack>`: lists `characters/*/collection.json` under the app data dir;
  for each valid manifest returns `{ manifest, sheets: { "<file>": "data:image/png;base64,…" } }`.
  Read-only. Path checks like `screens.rs` `resolve` (no `..`, no symlinks outside, folder names
  `[a-z0-9-]`), only `.png` and `collection.json`, size caps (manifest 1 MB, each PNG 16 MB, total
  64 MB), PNG magic check. A bad collection is skipped with a log line, never an error for the rest.
  Not called from the 1 s snapshot.
- Saved data: `Persisted.wardrobe: Wardrobe` with `#[serde(default)]`; `Wardrobe { names:
  HashMap<String, String> }` with `#[serde(default)]` on every field (later batches add companions,
  accessories, decor here; D-5). Exposed in the snapshot as `wardrobe` (or a dedicated getter).
  `set_character_name(id, name: Option<String>)`: trims, max 40 chars, `None`/empty removes.
- Tests: `Persisted` loads with and without `wardrobe`; `character_packs` refuses `..`, symlinks,
  oversize and non-PNG files; a valid fixture folder (generated, original) loads.

### Importer (Agent 02)

- `--collection <id>` required; output to the app data dir by default (`--out` to override, refused
  if the target is inside the git work tree unless git-ignored). `--provenance`, `--name`, `--licence`
  (required for imported), `--source`.
- Accepts a sprite sheet (today's cutting) or a folder of one PNG per character.
- Stable ids: a per-character pixel signature (`sig`); on re-import, figures are matched to the
  previous manifest by signature and keep their ids and names; new figures get new numbers; missing
  ones are marked `retired`; ids are never reused.
- `--migrate`: copies today's `src/characters/pack/{sheet.png,characters.json}` into
  `characters/crew/` as format 2 (`legacyIds: true`, `autoAssign: true`, `provenance: imported`, ids
  and names unchanged, signatures computed). Idempotent.
- `--dry-run`, atomic writes, a backup of the previous manifest.
- Tests on generated original fixtures (never the real pack): cutting, signature matching after
  reordering, retire, migrate idempotence, refusing a tracked output path.
- The team never runs the importer against the real app data folder; the Lead Developer runs
  `--migrate` once, with the Product Owner's OK.

### Frontend (Agent 03)

- `registry.ts`: no build-time import of `./pack/`. Collections come from `character_packs` (Tauri) or,
  in the browser preview only, from `src/characters/pack/` via `preview.ts` (dev entry, not in
  `index.html`'s graph). `charactersReady` keeps waiting for them, so nobody changes looks as they
  arrive. Format-1 data (the dev pack) is read as the legacy `crew` collection.
- Ids as above; `character(id)` resolves both forms; hand-out uses only `autoAssign` collections and
  never retired characters; existing looks are never changed.
- Gallery: characters grouped by collection with a provenance chip ("Original" / "Imported · stays on
  this Mac"), a rename control (pencil → inline field, Enter saves, Escape cancels, empty restores the
  file name), a Reload button that re-reads collections, and an empty state when no collection is
  found (explaining where packs live). Names shown everywhere use the custom name if set.
- Perf: sprite data URLs cached per (character, outline colour); the frame cache keyed by theme is
  cleared on theme change.
- Acceptance check: after `npm run build`, `dist/` contains no `sheet*.png` and no `characters.json`.

## Acceptance (whole batch)

`tsc`, `vitest`, `cargo test`, `npm run build` pass; `dist/` free of pack files; Python importer tests
pass; the preview shows the dev pack grouped and labelled; with no collections the app shows everyone
drawn and keeps their saved looks; after `--migrate` every saved look shows the same character as
before; renaming works and survives a restart; nothing under `src/characters/pack/` tracked.
