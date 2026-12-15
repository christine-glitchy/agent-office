# Spec: the team on campus, and helpers as characters

Approved 2026-12-15 (D31: "Both"). Owner: Lead Developer. Cosmetic only (D25): nothing here changes
what any Claude session does.

## 1. Agency staff (the seven specialists)

The seven project specialists (`.claude/agents/`) live on the campus as agency staff, each wearing a
character from the user's pack, standing at a fixed spot in a building:

| id (`kind`) | Name tag | Building | Stands by |
| --- | --- | --- | --- |
| `creative-director` | Creative Director | The Styling Room | mood board / costume storage |
| `character-designer` | Character Designer | Artist Lounge | bookcase |
| `frontend-developer` | Frontend Developer | Performance Centre | choreography screen |
| `backend-developer` | Backend Developer | Sound Lab | mixing desk |
| `game-designer` | Game Designer | Artist Lounge | games set-up |
| `qa-engineer` | QA Engineer | Performance Centre | tape marks / mirror wall |
| `architect-reviewer` | Tech Architect | Starship Lobby | management workspace |

- Campus themes only (not Summer's dream house). Spots are walkable tiles next to the named prop,
  chosen in the frontend from the layout by prop kind; staff never block a path (people don't block
  the nav grid) and every spot is reachable from the start (tested).
- Idle pose: standing, facing down, with the gentle idle of other standing people; still under
  Reduce Motion.
- **E beside a staff member** opens a small card: portrait, role, one line on what they own, and
  "Helping <agent> now" while they're running somewhere.
- **While a specialist is running as a helper** of any agent, they leave their spot and appear
  beside that agent's desk instead (one place at a time; first running match wins).

## 2. Helpers as characters

- Every helper (subagent an agent starts, `agent.helpers[]`) wears a pack character instead of the
  generic drawn figure.
  - Team specialists (`kind` is one of the seven ids) wear **their staff character**, and their name
    tag shows the role ("Frontend Developer").
  - Any other helper (`general-purpose`, `Explore`, …) wears a character picked deterministically
    from the characters nobody is wearing (stable per agent name + helper index; not saved), and its
    tag shows the kind in words ("General purpose").
- With no pack, helpers and staff fall back to drawn figures, as today.

## 3. Looks

- Staff looks are saved in the existing `looks` map under `@staff:<id>` keys, handed out by the
  existing `assign_looks` (anyone without a look gets an unworn character), and changeable in the
  Character Gallery (C), where the staff appear as a group "Agency staff".
- No backend change beyond accepting these keys, if `set_look`/`assign_looks` don't already accept
  arbitrary person keys (check first; if they validate keys, add `@staff:` ids to the allowed set).

## Tests

- Every staff spot is walkable and reachable on every campus mix (layout test pattern).
- Helper look selection is stable and prefers unworn characters (pure function).
- A running specialist is drawn at the desk, not at their spot (pure placement function).
