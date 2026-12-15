# Feature roadmap

Maintained by the Lead Developer. A phase starts only with the Product Owner's explicit approval,
after the previous phase is reviewed. Later phases may be researched, not built.

## Phase 1: Repository audit and team setup (current)

- [x] Repository audited; stack, functionality, agents, integrations and constraints recorded.
- [x] Seven specialist subagents in `.claude/agents/`.
- [x] Shared documentation in `docs/`; orchestration rules in `CLAUDE.md`.
- [x] Product Owner reviewed the setup and decided gaps 1, 2, 3, 4, 5 and 7 (D23–D28).
- [ ] Game mechanics proposals (Agent 05) reviewed by the Product Owner.

## Phase 2: Dreamy K-pop visual transformation (started 2026-12-15, D33; scope: refine, D24)

- [x] Batch 1 (D34): P1 readable everywhere, P2 calmer top bar, P3 sky and soft light. Built,
  reviewed (Agents 07 and 01), installed 2026-12-15.
- [x] Batch 2 (D35): P4 design tokens, P5 dreamy dialogs (one place + scrim, D34),
  P6 campus art. Built, reviewed (Agents 07, 01), tested (Agent 06), 2026-12-16; (`docs/DESIGN-SYSTEM.md`, `docs/CAMPUS-ENVIRONMENT.md` C3–C7).

Already built before this team was set up (2026-12-14/15, see `DECISION-LOG.md`): the five themes,
the campus with seven areas, the lobby and activity wall, building interiors, café and terrace,
exteriors, the whole-campus zoom, and the usage bar.

Proposed scope for review (Agent 01 leads):

1. Design-system audit: contrast in every theme, spacing and radius tokens, typography scale, the
   interface (top bar, panels, dialogs) brought into the dreamy direction.
2. Celestial and lighting details: sky and time-of-day tint, soft glows, sparkles, all optional
   under Reduce Motion and cheap per frame.
3. Interface polish: dialogs, inbox and team panel restyled with the tokens; empty, loading and error
   states; transitions.
4. Campus refinements the Product Owner asks for.

## Phase 3: Character universe and collection system (started 2026-12-16, D37; proposals first)

Collections (original vs imported, labelled), the three roles (avatar, companion, decoration),
wardrobe (accessory overlays), richer animation states and expressions, character names, support for
the user's official SKZOO and BT21 assets, kept local.

## Phase 4: Campus interactivity and agent behaviours

Interactive places (sit at the café, sing at karaoke, pose at the arch), cosmetic agent behaviours,
and the parked idea of idle or finished agents strolling to the café or lounge and back when work
arrives.

## Phase 5: Gamification and progression

Per `GAME-MECHANICS.md`: quests, XP, achievements, collection rewards, daily activities, seasonal
events, balance.

## Phase 6: Quality assurance and release

Full regression against `EXISTING-FUNCTIONALITY.md`, performance, accessibility audit, packaging.
Releasing needs approval; signing and notarisation would need an Apple Developer account.

## Gaps and conflicts found in the audit (need decisions)

1. **SKZOO and BT21 vs a public repo.** The vision features them; the fork on GitHub is public. Only
   user-supplied official or licensed assets can be used, and they must stay out of the repo (the
   pack folder is git-ignored). Needed: confirmation of the source and licence, and that they stay
   local. The team won't draw lookalikes.
2. **Phase 2 overlaps work already done.** The campus and themes exist. Decide whether Phase 2 is a
   refinement of what's there (recommended) or a fresh visual direction.
3. **"Agent behaviours" vs real sessions.** Agents are real Claude Code sessions; behaviours can only
   be cosmetic. Agents walking around was parked by the Product Owner on 2026-12-14.
4. **Gamification in a work tool.** Mechanics must not reward usage or pressure the user (principles
   in `GAME-MECHANICS.md`). Needs the Product Owner's agreement to those principles.
5. ~~Permissions are partly by instruction.~~ Resolved (D27): enforced by project settings and the
   team guard hook.
6. **Release.** The app is unsigned; distribution beyond this Mac needs signing and notarisation.
7. ~~Documentation and naming.~~ Resolved (D28): README and npm package renamed; bundle identifier
   and Rust crate name kept.
8. **Flaky test.** One Vitest run on 2026-12-15 had 4 failures that didn't recur. To investigate.
9. **Large modules.** `styles.css`, `world.ts` and `art.ts` are large; splitting them would ease
   parallel work by different agents.
