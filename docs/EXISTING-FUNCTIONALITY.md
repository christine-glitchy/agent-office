# Existing functionality: what must be preserved

Recorded 2026-12-15, at commit `c31dbe5` on branch `idolverse`. Everything here keeps working
through every phase unless the Product Owner approves a change, which is then logged in
`DECISION-LOG.md`. Reviewers (Agent 07) and QA (Agent 06) check new work against this list.

IDOLVERSE began as [Agent Office](https://github.com/RaghavR3/agent-office) (MIT). Most of what's
below is that app's; the IDOLVERSE additions are marked **(IDOLVERSE)**.

## 1. Agents and their lifecycle

- Each Claude Code session is an agent at a desk in its room. Agents get a name from a fixed list
  (`NAMES` in `src-tauri/src/office.rs`: Otto, Wren, Iris, Hugo, …) and keep it; a hire that reuses
  a name moves the earlier agent's screens to `screens/_earlier`.
- States (`AgentState` in `src/api.ts`): `starting`, `working`, `waiting` (permission prompt),
  `needs_you` (a question), `done`, `idle`. Agents type while working, stand up and wave when they
  need you, and leave a brief when they finish.
- **Hire** (E beside an empty desk, or the hire dialog): picks the room and, where there are areas,
  the area. `spawn_agent`.
- **Message** an agent, **stop** its turn (`stop_agent`), **done, start fresh** (`reset_agent`:
  keeps desk and area, clears the context), **remove** it (`remove_agent`).
- **Helpers**: subagents an agent starts are shown beside its desk; their threads can be read
  (`helpers`, `helper_work`).
- **Saved sessions**: closed sessions can be renamed, brought back with history (`claude --resume`)
  or forgotten (`rename_session`, `resume_session`, `forget_session`).
- **Unread news**: an agent's latest news waits in "Needs you" or "Finished" until seen
  (`mark_seen`, `mark_unread`).
- **Show work**: an agent's transcript (`work`), read from `~/.claude/projects/*.jsonl`, read-only
  and path-checked.
- **Quit**: closing the window hides it and agents keep working; quitting stops agents in the
  office's own terminals (asking first if anyone is mid-task), and each resumes at its own desk on the
  next launch.

## 2. Raggy, the chief of staff, and task routing

- Raggy stands at reception. ⌘K or E beside Raggy hands off a task (`delegate`, with attachments).
- Each request goes to a no-tools Haiku session with the roster; Raggy answers with a `route` block
  the app acts on, and asks you only when the task could go to more than one room or area
  (`choose_route`, `answer_request`, `cancel_request`, `dismiss_request`). Request states: queued,
  sent, asking, routing, routed, replied, failed, cancelled.
- Raggy writes a **briefing**, a rundown of what needs you (`brief_now`, `dismiss_brief_item`).
- Raggy can be renamed (`rename_cos`; the first-run naming dialog).

## 3. Briefs, questions and screens

- Agents started here are asked (`src-tauri/src/contract.rs`) to finish with a `brief` block:
  headline, points, questions you answer with a click, links. Parsed by `brief.rs`, with a fallback
  for sessions started elsewhere. Questions are answered with `answer_ask`.
- **Screens**: small web pages an agent builds about its task (`AGENT_OFFICE_SCREENS`), served on
  `screen://`, sandboxed, kept after `/clear` and after the agent leaves; the Screens view (V).
- Links open only if `https://` (`links`, `open_link`).

## 4. Rooms

- A room is a repo or folder. In Orca, Orca's repos and workspaces; in cmux, folders added or where
  Claude was started; in the office's own terminals, folders added. Named Orca workspaces or git
  worktrees are **areas** within a room; agents wear their area beside their name.
- Add (`add_room`), rename (`rename_room`; empty goes back to the original), hide (`set_room_hidden`)
  and reorder (`move_room`) rooms. Names, order and hidden rooms are kept separately per host.
- **(IDOLVERSE)** Each room has a department (`set_room_style`: performance, sound, styling, lounge,
  or automatic rotation) that decides which campus building it stands in.

## 5. Where agents run (hosts) and integrations

- Settings picks the host: Automatic (Orca, then cmux, then Built-in), Orca, cmux or Built-in
  (`set_host`). Switching loses nothing.
- **Built-in** (`pty.rs`): the office runs `claude` in its own pseudo-terminals (argument lists,
  never a shell), keeps each screen (`vt100`) and streams it to the terminal panel (xterm.js). The
  panel types only into terminals the app started (`open_terminal`, `terminal_*`). Claude sign-in
  (`claude_sign_in`) and its path (`set_claude_path`).
- **Orca** (`orca.rs`): Orca's local runtime socket; Orca's hook cache for pane status
  (`status.rs`); Orca's saved accounts and plan usage, account switching refused mid-task
  (`switch_account`, `refresh_usage`).
- **cmux** (`cmux.rs`): `/tmp/cmux.sock`, optional socket password (`set_cmux_password`).
- **Status hook** (`hooks.rs`, `install_hooks`, `uninstall_hooks`): opt-in, one marked command per
  event in `~/.claude/settings.json`, backup to `settings.json.before-agent-office`, removable. Writes
  `~/.agent-office/sessions/<pid>.json` for sessions in Orca, cmux or the office only, deleted when the
  process exits. Built-in sessions get the hook via `--settings`, installing nothing.
- **(IDOLVERSE)** **Usage from all sessions** (`set_usage_everywhere`): opt-in, marked status line in
  `~/.claude/settings.json` that saves usage to `~/.agent-office/usage.json` then runs the user's own
  status line; keeps theirs in `~/.agent-office/statusline-before.json` and restores it exactly.
- **MCP servers**: list, add a remote server at user scope, sign in, reconnect failing ones
  (`mcp_add`, `mcp_sign_in`, `mcp_reconnect`; `mcp.rs`). **Skills** and slash commands for the
  composer (`skills`). **Attachments** pasted, dropped or picked (`save_attachment`,
  `import_attachment`).
- **Notifications** on or off (`set_notifications`).

## 6. The world and the interface

- A walkable pixel world drawn on canvas. You walk; agents sit at desks, stand to wave, and the chief
  of staff stands at reception. Pathfinding on a walkability grid (`src/office/nav.ts`, `navFor`).
  Agents don't walk between places today: they appear at their desks.
- **Top bar**: counts (working, need you), "1 to sign in" (MCP), the usage bar, notifications, Screens
  (V), Team (T), **(IDOLVERSE)** Characters (C), Settings. **Usage bar** **(IDOLVERSE wording)**:
  "Session 47% · resets 3:40 pm (in 37m)", the week, Fable, and its panel of accounts.
- **Panels and dialogs**: Needs you / Finished inbox, Team list (**IDOLVERSE**: grouped by building on
  the campus), agent dialog, chief-of-staff dialog, hire, add room, settings, quit, screens, terminal
  panel, toasts.
- **(IDOLVERSE)** Themes PINK VENOM, DREAM (default), EUPHORIA, MIDNIGHT on the campus, and Summer
  in the original dream house (`set_theme`). A saved theme wins; offices named for Summer keep it.
- **(IDOLVERSE)** Characters: the user's own sprite pack (local only), the gallery, a look per
  person (`set_look`, `assign_looks`).
- **(IDOLVERSE)** The campus (see `CAMPUS-ENVIRONMENT.md`), the live activity wall, standees and the
  fit-the-window zoom step.

## 7. Keyboard and pointer

| Input | Does |
| --- | --- |
| WASD, arrow keys, click the floor | Walk (Shift to hurry) |
| Click a person, or E beside them | Open their screen or brief, answer, read their work |
| ⌘K, or E beside Raggy | Hand off a task |
| E beside an empty desk / a "+ New studio" plot | Hire / add a room (to that building) |
| N | Go to the next person waiting on you |
| V | Screens |
| T | Team |
| C **(IDOLVERSE)** | Characters |
| J **(IDOLVERSE)** | Agency Book (also E at a lobby trophy case) |
| E at a tour stop **(IDOLVERSE)** | Perform (Concert Tour); walk or Esc ends the show |
| E or click beside a staff member **(IDOLVERSE)** | Their staff card |
| Scroll, pinch, + and − | Look around and zoom; the world opens fitted to the window (**IDOLVERSE**), + zooms in, − past the fit or the Fit button fits again |
| Esc | Close a dialog |

## 8. Data and files

- **App data** (`~/Library/Application Support/com.raghav.agentoffice/`): `office.json` (the
  `Persisted` struct in `office.rs`: names, managed agents, requests, room names, order and hidden
  rooms, folders, saved sessions, briefing, desks, titles, host, cmux password, Claude path,
  notifications, and **(IDOLVERSE)** `theme`, `room_styles`, `looks`, `game`, `wardrobe` (names,
  `decor`), `scenery` (3B: seasonal looks, weather, hemisphere)), the contracts, attachments, screens. **(IDOLVERSE, 3A)** If `office.json` can't be read or
  parsed it is first copied to `office.json.bad-<unix ms>` in the same folder; if that copy fails, the
  app doesn't save for that session, so the original is never overwritten.
- **`~/.agent-office/`**: hook session files, `usage.json`, `statusline-before.json`.
- **Must not change without approval**: bundle identifier `com.raghav.agentoffice`; hook markers
  `agent-office-hook`, `agent-office-status`; `~/.agent-office` paths; `AGENT_OFFICE_SCREENS`,
  `AGENT_OFFICE_TERMINAL`, `AGENT_OFFICE_STATUSLINE`; the agent contract text; `Persisted` field
  names and their meaning (fields are only ever added, with `#[serde(default)]`).

## 9. Safety properties

- The webview can call only the app's own commands (`capabilities/default.json`); no shell plugin;
  the CSP blocks remote content.
- Commands to Orca or cmux are built from generated values only; task text is typed into Claude after
  it starts, never through a shell.
- Screens are sandboxed; their buttons message their agent only while the pointer is on the page, at
  most once a second.
- Settings-file edits are opt-in, marked, backed up and reversible.

## 10. Development tools that must keep working

- `npm run tauri dev`, `npm run tauri build -- --bundles app`, `npm run build`, `npx vitest run`,
  `cargo test` (in `src-tauri/`).
- The browser preview: `http://localhost:1420/preview.html` with `?theme=<id>`, `?builtin`,
  `&nousage`.
- `scripts/import-characters.py` for the sprite pack.

## Known conflicts and open questions

See "Gaps and conflicts" in `FEATURE-ROADMAP.md`; nothing here has been changed to resolve them.
