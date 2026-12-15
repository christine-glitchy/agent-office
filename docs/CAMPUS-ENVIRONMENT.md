# Campus environment

Owner: Agent 01 (design), Agents 02 and 03 (art and code). As built on 2026-12-15, in
`src/campus/layout.ts` (map) and `src/campus/art.ts` (art). Used by PINK VENOM, DREAM, EUPHORIA and
MIDNIGHT; Summer uses the original office (`src/office/layout.ts`).

## Map

```
 hedge ─────────────────────────────────────────────────────────────────
  PERFORMANCE CENTRE      SOUND LAB         THE STYLING ROOM   (doors face down)
 ════════════════ main path, lamp posts both sides ══════════════════════
  COMEBACK CAFÉ ══ STARSHIP LOBBY ══ ARTIST LOUNGE           (doors face up and sideways)
  DREAMSCAPE terrace, behind the lobby: beds · tables · arch · stage · frame · beds
 hedge ─────────────────────────────────────────────────────────────────
```

- Tiles are 16 px. Compact and landscape (D32, `docs/specs/compact-campus.md`): 38 tiles tall
  whatever the number of studios; buildings grow sideways, so the width grows (64 tiles with one
  studio, 73 with one per department). The world opens fitted to the window.
- Outdoors: lawn, paved paths (three wide), the timber terrace. Trees, shrubs and wildflowers are
  placed deterministically, only on lawn with lawn all round, so no path is narrowed.

## Buildings

**Department buildings** (Performance Centre, Sound Lab, The Styling Room, Artist Lounge). Each
department is a building; each repo or folder in that department is a **studio** in it: two
rows of rooms either side of a two-tile corridor, entered through a small hall behind the front
door. More studios make a building longer, never taller. Each building has, from the door: its studios (a row of desks, one per agent plus
a free one; a busier studio is wider, never deeper), a **+ New studio** plot (adds a folder
straight into that department), and its own space:

| Building | Studio touches | Its own space |
| --- | --- | --- |
| Performance Centre | mirror wall, speaker | Rehearsal room: mirror wall, speakers, tape marks, choreography screen |
| Sound Lab | acoustic panels, rack, mic | Vocal booths: two booths, mixing desk with headphones, rack, mic |
| The Styling Room | mood board, dress form, vanity | Costume storage: clothes rails, hat-box shelf, dress form, makeup station |
| Artist Lounge | photos, gacha, plush | Karaoke & games: karaoke screen and mic, games set-up, beanbags, bookcase, sofa, table |

A room's department is picked in the Team panel, or follows a rotation ("Auto").

**Starship Lobby**: four doors (main path, plaza, café, lounge). Reception with the chief of staff;
the IDOLVERSE star medallion in the marble; the **executive office** (the user starts here: executive
desk, chair, bookcase, plants); the management workspace (two dashboard desks) under the live
**activity wall** (LIVE, counts of working, needs you and done, a light per agent); the visitors'
waiting area; the hall of fame (trophy cases).

**Comeback Café**: kitchen behind the counter (range, fridge, menu board, tiled floor), coffee
counter and dessert case, two vending machines, six tables, a fan corner with cardboard **standees**
of the user and the chief of staff wearing their current looks.

**Dreamscape** (terrace): stage with spotlights, speakers and benches; a flower arch to walk
through; a giant photo frame; parasol tables; raised flower beds; lamp posts strung with lights.

## Outsides

Each building's outer walls carry its roofline colour; its front has windows in its own material:
lobby glass, Performance timber, Sound Lab charcoal panels with an on-air light, Styling blush and
gold, Lounge lavender, café cream brick under a striped awning. Outside doors have glass frames and a
doormat. The boundary is a clipped hedge.

## Invariants (tested in `src/office/layout.test.ts`)

From where the user starts, for every campus size and department mix: Raggy, every door, every desk
(seated, hiring and waving spots), every plot, every building's space and every piece of furniture
can be reached; every path between two buildings ends in a door at both ends; every building joins
the paths without crossing the lawn.

## Extending it

A new building type means: a department in `src/campus/departments.ts`, its floor tile and
furnishing in `layout.ts`, its art and facade in `art.ts`, and the tests extended. A new decoration
means a sprite in `CAMPUS_ART` and a placement that keeps the invariants.
