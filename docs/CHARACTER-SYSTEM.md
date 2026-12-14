# Character system

Owner: Agent 02 (Character & Asset Designer). As built on 2026-12-15.

## What exists

- **Drawn figures** (original): procedural people in `src/office/art.ts` (`figureFrames`), and the
  dogs Summer uses. Everyone without a character from a pack wears one.
- **The user's sprite pack** (imported, local only): `scripts/import-characters.py` cuts the user's
  sprite sheet into figures and portraits and writes `src/characters/pack/sheet.png` and
  `characters.json` (`{collection, height, characters: [{id, name, body, portrait}]}`). The current
  pack has 33 characters named "Idol 01" to "Idol 33" in the collection "IDOLVERSE Crew".
  `src/characters/pack/` is **git-ignored**: it never reaches the public repo.
- **Frames** (`src/characters/registry.ts`): from one standing pose, walk (lifted steps, mirrored
  for left), sit-and-type (top of the figure above the chair, with a typing bob) and wave, each
  outlined in the theme's outline colour; portraits for dialogs.
- **Looks** (`src/characters/looks.ts`): `looks` in `office.json` maps a person (`@you`, `@cos`, or
  an agent's name) to a character id, or `drawn`. Anyone without one is handed an unworn character
  (stable hash; shared only once all are worn). Choosing one never changes anyone else's.
- **Gallery** (`src/ui/CharacterGallery.tsx`, key C): pick a person, then a character; shows who wears
  what. The agent dialog's portrait opens it for that agent.
- **Standees**: the café's cardboard standees show the user's and the chief of staff's current looks.

## Rules

1. **Copyright**: no SKZOO, BT21 or other copyrighted characters, and no lookalikes, are drawn,
   scraped, traced or redistributed. Collections featuring them may use only official assets the user
   supplies or licenses, imported locally.
2. **Imported stays local**: imported art lives only in git-ignored folders and local builds; it is
   never committed, embedded in code, or published.
3. **Provenance is visible**: every collection is labelled **original** or **imported** in its data
   and in the gallery. (Not yet built: today's single pack has no label.)
4. **No identification**: the team never describes who imported characters depict.
5. **Existing looks are kept**: a format change must load the current `looks` and pack unchanged.

## Roles (planned, Phase 3, needs approval)

Every character can serve as:

- **Avatar**: the user or an agent wears it (exists today).
- **Companion**: a small character that follows its owner around the campus.
- **Campus decoration**: a standee, plush or poster placed in the world (standees exist for two
  people today).

## Specifications for imported packs (current importer)

- Transparent PNG sheet; figures separated by transparent space, roughly in rows.
- Each figure cropped to its own pixels, scaled to 40 px tall (`--height`), alpha thresholded so
  edges stay crisp; portrait a square from the top.
- One pose is enough; walk, sit and wave are derived. Richer packs (separate walk, sit, wave,
  expressions) would need an importer change (Phase 3 proposal).

## Open questions for the Product Owner

- Which official SKZOO and BT21 assets, under what licence, and confirmation they stay local.
- Character names: keep "Idol 01–33" or rename (and how).
- Collections, wardrobe (accessory overlays), companions: scope and order.

## Naming and organisation standards

- Collections: a folder per collection under `src/characters/pack/` (planned), each with its
  `characters.json`. Ids: lowercase, collection prefix (`crew-01`); the current pack's `s01`… are kept
  for compatibility.
- Campus sprites: kebab-case kinds in `CAMPUS_ART` (`dessert-case`, `photo-arch`); floor drawings in
  `campusFloor`.
