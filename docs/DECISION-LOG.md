# Decision log

Every decision that materially shapes IDOLVERSE, newest last. Never edit or delete an entry: to
change a decision, add a new entry that supersedes it and says so. Maintained by the Lead Developer.

| # | Date | Decision | Decided by | Notes |
| --- | --- | --- | --- | --- |
| D1 | 2026-12-14 | Redesign Agent Office as IDOLVERSE, a K-pop-inspired entertainment agency campus, preserving all existing functionality. | Product Owner | Original brief. |
| D2 | 2026-12-14 | Use placeholder or original artwork; do not bundle or reproduce copyrighted SKZOO or BT21 artwork without permission. The team won't design lookalikes. | Product Owner / Lead Developer | Still in force; see D21. |
| D3 | 2026-12-14 | Keep Summer as a fifth theme, in the original dream house. | Product Owner | |
| D4 | 2026-12-14 | Department styles assigned per room are fine. | Product Owner | |
| D5 | 2026-12-14 | Stay with the original procedural art for now. | Product Owner | Superseded in part by D10 for characters. |
| D6 | 2026-12-14 | Work in the Product Owner's own fork (github.com/christine-glitchy/agent-office), branch `idolverse`. | Product Owner | The fork is public. |
| D7 | 2026-12-14 | Keep the bundle identifier, hook markers, `~/.agent-office` paths, `AGENT_OFFICE_SCREENS` and the agent contract unchanged. | Lead Developer | Protects existing data and integrations. |
| D8 | 2026-12-14 | Move the café to the bottom left; extend the lobby rug. | Product Owner | Office-dressing era; superseded by the campus (D12). |
| D9 | 2026-12-14 | Show the usage bar in the top bar at all times. | Product Owner | |
| D10 | 2026-12-14 | Build characters from the Product Owner's own sprite sheet; keep the sheet and the pack local only (git-ignored) and never describe who they depict. | Product Owner / Lead Developer | |
| D11 | 2026-12-14 | Campus redesign: each department is a building; repos are studios inside. | Product Owner | |
| D12 | 2026-12-14 | Summer keeps its original dream house. | Product Owner | Reaffirms D3. |
| D13 | 2026-12-14 | Agents walking between areas: ignore for now. | Product Owner | Parked; see roadmap Phase 4. |
| D14 | 2026-12-14 | The executive office is where the user starts. | Product Owner | |
| D15 | 2026-12-14 | Join the lobby's side paths to the café and lounge with doors. | Product Owner | |
| D16 | 2026-12-14 | Add a zoom step that fits the whole campus in the window. | Product Owner | |
| D17 | 2026-12-14 | Install each new build into Applications (by moving, so no duplicate). | Product Owner | |
| D18 | 2026-12-15 | Usage bar: "Session N% · resets <time> (in <countdown>)". | Product Owner | |
| D19 | 2026-12-15 | Usage from every Claude Code session through an opt-in Settings switch that edits `~/.claude/settings.json` (marked, backed up, reversible). | Product Owner | |
| D20 | 2026-12-15 | Approval-based team: the Lead Developer orchestrates seven specialist subagents; PROPOSE → REVIEW → APPROVE → IMPLEMENT → TEST → PRESENT. | Product Owner | Master team setup brief. |
| D21 | 2026-12-15 | Character collections may feature SKZOO and BT21 only from official assets the Product Owner supplies or licenses; no scraping or redistribution; original art clearly distinguished. | Product Owner | Open: source, licence, and keeping them out of the public repo (roadmap gap 1). |
| D22 | 2026-12-15 | Phase 2 doesn't start until the Product Owner explicitly approves it. | Product Owner | |
| D23 | 2026-12-15 | SKZOO and BT21 assets (official, supplied or licensed by the Product Owner) stay local only: never committed or pushed to the public fork. | Product Owner | Resolves roadmap gap 1. |
| D24 | 2026-12-15 | Phase 2 refines the existing campus and themes rather than starting a new visual direction. | Product Owner | Phase 2 itself still awaits explicit approval to start. |
| D25 | 2026-12-15 | Agent behaviours in the world are cosmetic only: they never change what the Claude session does, its prompt or contract, or routing. | Product Owner | |
| D26 | 2026-12-15 | Add game mechanics, under the principles in `GAME-MECHANICS.md`. Agent 05 proposes a first set; each mechanic still needs approval before it is built. | Product Owner | |
| D27 | 2026-12-15 | Enforce subagent permissions with project settings and hooks, not by instruction alone. | Product Owner | |
| D28 | 2026-12-15 | Rename the README and npm package to IDOLVERSE. The bundle identifier and the Rust crate name (`agent-office`, the process name) stay. | Product Owner / Lead Developer | |
| D29 | 2026-12-15 | Build P0 (game switch On / Quiet / Off) and P2 (Agency Firsts) first. | Product Owner | Defaults chosen by the Lead Developer for open questions: mode starts On; milestones already true on first launch are awarded silently. Firsts that depend on P4 (café order, karaoke, stage, photo) wait for P4. |
| D30 | 2026-12-15 | Add Concert Tour achievements: perform at five campus venues (tour stops); each campus theme is a tour city. | Product Owner | Spec in `docs/specs/agency-firsts-and-tour.md`. Introduces the "perform" interaction at those venues only. |
| D31 | 2026-12-15 | Show agents as characters, "Both": the seven specialists live on campus as agency staff wearing pack characters, and every helper (subagent) wears a character instead of a generic figure; a running specialist appears beside the agent it's helping. | Product Owner | Cosmetic only (D25). Spec: `docs/specs/agents-as-characters.md`. Building assignments chosen by the Lead Developer; easy to change. |
| D32 | 2026-12-15 | Redesign the campus to fit the screen: a compact landscape map whose buildings grow sideways, opening fitted to the window and refitting on changes. | Product Owner | Chosen over "just open fitted" and a fixed-size campus with floors. Spec: `docs/specs/compact-campus.md`. |
| D33 | 2026-12-15 | Start Phase 2 (dreamy K-pop visual transformation), as a refinement of the existing campus and themes (D24). It opens with Agent 01's design audit and plan, for approval before implementation. | Product Owner | |
| D34 | 2026-12-15 | Phase 2 first batch: P1 (contrast and one set of status colours), P2 (calmer top bar), P3 (sky and soft light). Filled buttons use a deeper `--accent-strong`; the sky's stars twinkle slowly by default (still under Reduce Motion). For P5 later: all dialogs in one place with a light scrim. | Product Owner | Lead Developer defaults from Agent 01's recommendations: status colours unified to the world's values; usage text shortens below 1600 px with the full D18 wording in its tooltip and panel; no new font (Archivo's bundled width axis); a fixed mood per theme, not the clock; fit zoom unchanged. P4–P6 come back for approval after this batch. |
| D35 | 2026-12-15 | Phase 2 batch 2: P4 (design tokens), P5 (dreamy dialogs, one place + scrim), P6 (campus art C3–C7). | Product Owner | Lead Developer: `styles.css` is split mechanically into `src/styles/` (byte-identical output) as the first step of P4. Spec: `docs/specs/phase2-batch2.md`. |
| D36 | 2026-12-16 | Panels over the campus: "Both": a slim inbox (collapsed by default, expands on click, hover or Enter) and Fit makes room for open panels. | Product Owner | Lead Developer: N keeps its meaning (next person waiting); hover-expanding doesn't re-fit. Spec: `docs/specs/inbox-and-fit.md`. Resolves DESIGN-SYSTEM decision 10; refines D16/D32. |
| D37 | 2026-12-16 | Start Phase 3 (character universe and collection system). | Product Owner | Proposals first (Agents 02, 05, 07); nothing is built until the Product Owner approves a scope. |
| D38 | 2026-12-16 | Phase 3 choices: first batch is the foundation (labelled collections, multi-pack importer with stable ids, character renaming, gallery fix); imported packs load at runtime from the app data folder instead of being built into the app; unlocks follow option B (every character always available, a free starter set, a few extras earned through campus play, a one-way open-all); companions start with the user's avatar. | Product Owner | Lead Developer: worn items and names saved in a separate `wardrobe` field, never in `game` (game off undresses no one). The Lead Developer runs the one-time `--migrate` with the Product Owner's OK. Spec: `docs/specs/phase3-batch1.md`. |
| D39 | 2026-12-16 | Phase 3 batch 2 is "life" (C-P5/C-P6, part A): idle breathing for everyone, blinking for drawn figures, one-shot emotes (♪ starts work, sparkle finishes, zzz after 10 min idle, heart after a show), never for needs-you; still under Reduce Motion. Supplied poses and expressions (part B) deferred until there's art with them. | Product Owner | Lead Developer: chosen over decorations (Agent 07's D-9 order) and companions; existing badges unchanged. Spec: `docs/specs/phase3-batch2.md`. |
| D40 | 2026-12-16 | Batch 2 emote rules widened (amends D39's table): ♪ also fires when a finished agent starts working again (`done` → `working`); the zzz also counts a finished agent whose result has been read (`done`, no ✓ badge) resting for 10 minutes, the stretch starting when it was read. Still never for needs-you or waiting. | Product Owner | Lead Developer: QA found the backend shows an agent that has replied as `done` from then on (`office.rs` `derive`), never `idle` again, so D39 as written would show the ♪ once per agent and the zzz almost never. Spec updated. |
