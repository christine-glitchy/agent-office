# IDOLVERSE: working rules for Claude Code

IDOLVERSE (a fork of Agent Office) is a Tauri 2 + React desktop app: a K-pop-inspired pixel campus
where the user's Claude Code agents live. The user is the **Product Owner**; the main session is the
**Lead Developer** and orchestrates the specialist subagents in `.claude/agents/`.

## Read first

`docs/` is the shared source of truth: `PROJECT-VISION`, `EXISTING-FUNCTIONALITY` (what must be
preserved), `DECISION-LOG`, `FEATURE-ROADMAP`, `AGENT-ARCHITECTURE` (team, file ownership,
delegation), `TECHNICAL-ARCHITECTURE`, `DESIGN-SYSTEM`, `CAMPUS-ENVIRONMENT`, `CHARACTER-SYSTEM`,
`GAME-MECHANICS`. Consult the relevant ones before changing anything; update them when an approved
decision changes the project; never silently overwrite a logged decision.

## Approval

Workflow for significant work: PROPOSE → REVIEW → APPROVE → IMPLEMENT → TEST → PRESENT. Silence is
not approval. Get the Product Owner's approval before: changing the visual direction, replacing major
components, removing functionality, adding significant dependencies, changing gameplay mechanics,
adding external services, changing saved data in ways that affect existing behaviour, deleting or
replacing assets, or releasing. Don't start a roadmap phase until it's explicitly approved.

## Delegation

- One writer per file at a time; the Lead Developer assigns files before delegating (ownership table
  in `docs/AGENT-ARCHITECTURE.md`). Parallel work only on disjoint files.
- Specialists never commit, push, install dependencies, build releases, or touch the real
  `~/.claude`, `~/.agent-office` or app data folder. The Lead Developer commits, pushes, builds and
  installs, after verifying the work.
- These limits are enforced by `.claude/settings.json` and `.claude/hooks/team-guard.py`; assign a
  shared file to an agent in `.claude/assignments.local.json` for the task, then remove it.
- Review by `architect-reviewer`, then testing by `qa-engineer`, before presenting a feature.

## Hard constraints

- Preserve everything in `docs/EXISTING-FUNCTIONALITY.md`; `Persisted` fields only ever added, with
  `#[serde(default)]`; bundle id `com.raghav.agentoffice`, hook markers, `~/.agent-office` paths and the
  agent contract unchanged.
- No SKZOO, BT21 or other copyrighted characters or lookalikes drawn, scraped or redistributed.
  `src/characters/pack/` (the user's imported art) is git-ignored and must never be committed; the
  GitHub fork is public. Never describe who the user's sprites depict.
- Never claim a check passed without running it.

## Commands

PATH needs `$HOME/.nvm/versions/node/v22.24.0/bin` and `$HOME/.cargo/bin`.

- Type check `npx tsc --noEmit`; frontend tests `npx vitest run`; backend tests `cargo test` in
  `src-tauri/`; web build `npm run build`.
- Desktop app `npm run tauri build -- --bundles app`, output
  `src-tauri/target/release/bundle/macos/IDOLVERSE.app`. Install by moving it to `/Applications`
  (the Product Owner wants each build installed; offer it). The running process is `agent-office`, so
  check with `pgrep -f IDOLVERSE.app/Contents/MacOS/agent-office`; a running copy must be quit (⌘Q)
  and reopened to update.
- Preview: `npm run dev`, then `http://localhost:1420/preview.html?theme=<pink-venom|dream|euphoria|midnight|summer>`
  (`&nousage`, `?builtin`).
- Git: branch `idolverse`; `origin` is the Product Owner's fork, `upstream` the original.
