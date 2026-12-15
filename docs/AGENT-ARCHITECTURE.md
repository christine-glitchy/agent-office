# Agent architecture

How IDOLVERSE's agents work today, and how the development team is organised. As of 2026-12-15.

## Part 1: the app's agents

### What an agent is

An agent is a real Claude Code session. It isn't simulated: it runs on the user's Claude plan, in a
terminal (the office's own, Orca's or cmux's), in a room's folder. The app observes it and shows it
as a resident of the campus.

- **Workers**: one per session at a desk in its room. Identity: a name from a fixed list, kept for
  the session's life; an optional area; a look (character) **(IDOLVERSE)**.
- **Chief of staff (Raggy by default)**: a no-tools Haiku session that routes requests and writes the
  briefing. Stands at reception.
- **Helpers**: subagents a worker starts; shown beside its desk.

### Where state comes from

| Source | Gives |
| --- | --- |
| The host (`pty.rs`, `orca.rs`, `cmux.rs`) | Which terminals exist, their folders |
| Hook files (`hooks.rs`, Orca's `last-status.json` via `status.rs`) | State, last prompt, current tool, last message; the latest source wins |
| `brief.rs` | The finished agent's brief |
| `transcript.rs` | Its work, read-only |
| `screens.rs` | Its screens |
| Status line (`usage.rs`) | Plan usage |

### Lifecycle

`hire (spawn_agent) → starting → working ⇄ waiting / needs_you → done → (message → working) …
→ reset (fresh context) or remove`. Quit stops built-in agents; they resume on next launch.

### Routing

A request (⌘K) is queued, sent to the chief of staff with the roster, and routed by the `route`
block it answers with, or it asks the user to choose. The app then hires or messages the agent.

### Movement

Only the user's avatar walks (A* path on the nav grid). Agents are placed at their desk slot, sit,
type, stand to wave; helpers stand beside the desk; the chief of staff stands at reception. Agents
walking between places is a parked idea (see `FEATURE-ROADMAP.md`).

### The rule for any future "behaviour"

Agent behaviours in the world are **cosmetic**: they may change how an agent looks or where it's
drawn, never what the Claude session does, the prompt or contract it's given, or how tasks route.

## Part 2: the development team

The Lead Developer (the main Claude Code session) orchestrates seven project subagents defined in
`.claude/agents/`. The user is the Product Owner.

| # | Agent (file) | Owns | Writes | Tools |
| --- | --- | --- | --- | --- |
| 01 | Creative Director & UI/UX (`creative-director`) | Design system, campus design, journeys, accessibility | `docs/DESIGN-SYSTEM.md`, `docs/CAMPUS-ENVIRONMENT.md` | Read, Grep, Glob, Bash (look only), Write, Edit |
| 02 | Character & Asset Designer (`character-designer`) | Characters, sprites, decorations, asset standards | `src/campus/art.ts`, `src/campus/font.ts`, `src/characters/*.ts`, `scripts/import-characters.py`, `docs/CHARACTER-SYSTEM.md` | Read, Grep, Glob, Bash, Write, Edit |
| 03 | Frontend Developer (`frontend-developer`) | UI, world rendering, animation, design tokens in code | `src/App.tsx`, `src/ui/**`, `src/office/world.ts`, `Office.tsx`, `preview.ts`, CSS, `src/themes/**`, `src/api.ts` (shared) | Read, Grep, Glob, Bash, Write, Edit |
| 04 | Backend & Systems Developer (`backend-developer`) | Rust backend, data, lifecycle, routing, integrations | `src-tauri/**`, `src/api.ts` (shared) | Read, Grep, Glob, Bash, Write, Edit |
| 05 | Game Mechanics Designer (`game-designer`) | Quests, XP, rewards, events, balance | `docs/GAME-MECHANICS.md` | Read, Grep, Glob, Write, Edit (no Bash) |
| 06 | QA & Testing Engineer (`qa-engineer`) | Testing, regression, bug reports | `**/*.test.ts`, fixtures | Read, Grep, Glob, Bash, Write, Edit |
| 07 | Technical Architect & Code Reviewer (`architect-reviewer`) | Review, debt, security, performance | Nothing (review only) | Read, Grep, Glob, Bash (verify only) |

Shared by assignment only: `src/campus/layout.ts`, `src/office/nav.ts`, `src/office/layout.ts`,
`src/office/art.ts`. The Lead Developer owns `CLAUDE.md`, `docs/PROJECT-VISION.md`,
`docs/FEATURE-ROADMAP.md`, `docs/DECISION-LOG.md`, `docs/AGENT-ARCHITECTURE.md`,
`docs/TECHNICAL-ARCHITECTURE.md` and `docs/EXISTING-FUNCTIONALITY.md`, and alone commits, pushes,
builds the app and installs it.

### Delegation rules

1. One writer per file at a time. Before delegating, the Lead Developer names the files each agent
   may touch; two agents never hold the same file at once. Parallel work only on disjoint files.
2. Specialists act only on an approved plan or an explicit review/research request.
3. Specialists never commit, push, install dependencies, build releases or touch the user's real
   `~/.claude`, `~/.agent-office` or app data.
4. Every specialist report ends with: work completed, files affected, decisions (flagging those
   needing approval), assumptions, outstanding issues, recommendations.
5. The Lead Developer verifies claims (re-runs the tests, looks at the change) before presenting them.
6. Enforced, not just instructed (D27): each agent's `tools` list; `.claude/settings.json` denies
   everyone edits to `src/characters/pack/` and `git add -f`; and `.claude/hooks/team-guard.py`
   (a PreToolUse hook keyed on the subagent's `agent_type`) limits each team member's writes to the
   files it owns above, and refuses every subagent git changes, installs, release builds and the
   user's real `~/.claude`, `~/.agent-office` and app data. To give an agent a shared file for a
   task, the Lead Developer lists it in `.claude/assignments.local.json`
   (`{"frontend-developer": ["src/campus/layout.ts"]}`) and removes it afterwards.

### Workflow for every feature

PROPOSE → REVIEW → APPROVE → IMPLEMENT → TEST → PRESENT:

1. Understand the outcome; review the relevant existing functionality.
2. Ask the specialists needed for recommendations (in parallel when independent).
3. Consolidate into one plan: files, owners, risks, tests, decisions needing approval.
4. Present to the Product Owner; wait for explicit approval (silence is not approval).
5. Delegate implementation on disjoint files; coordinate integration.
6. Architect review (Agent 07), then QA (Agent 06); fix what they find.
7. Present the result with the real test output; log decisions; update docs.
