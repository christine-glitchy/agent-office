import { type MouseEvent, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ACHIEVEMENTS, earnedCount } from "../game/achievements";
import { Agent, CosRequest, Room, Snapshot, api, areaColor, isBusy, needsSetup, needsYou } from "../api";
import { Portrait } from "./Dialog";
import { EmptyState } from "./EmptyState";
import { DEPTS, type Dept, deptDef, deptsFor } from "../campus/departments";
import { themeDef } from "../themes";
import { UsageButton, UsagePanel } from "./Usage";
import { ConnectionsButton, ConnectionsPanel } from "./Connections";

type FitRect = { x: number; y: number; w: number; h: number };
/** Measures a panel now, for Fit (CSS px of the window), or null when it takes no room. */
type Measure = () => FitRect | null;

export type Waiting = { kind: "agent"; agent: Agent; room: string } | { kind: "cos"; req: CosRequest };

const roomName = (snap: Snapshot, id: string) => snap.rooms.find((r: Room) => r.id === id)?.name ?? "";
const where = (snap: Snapshot, a: Agent) => roomName(snap, a.roomId) + (a.area ? `, ${a.area}` : "");

export function AreaChip({ area }: { area: string | null }) {
  if (!area) return null;
  return (
    <span className="area-chip" style={{ background: areaColor(area) }}>
      {area}
    </span>
  );
}

/** Only things that are actually blocked on you: questions, permission prompts, Raggy asking where to route. */
export function needsList(snap: Snapshot): Waiting[] {
  const asks: Waiting[] = snap.requests.filter((r) => r.state === "asking").map((req) => ({ kind: "cos", req }));
  const agents: Waiting[] = snap.agents
    .filter((a) => a.role === "worker" && needsYou(a))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((agent) => ({ kind: "agent", agent, room: where(snap, agent) }));
  return [...asks, ...agents];
}

export function finishedList(snap: Snapshot): Agent[] {
  return snap.agents.filter((a) => a.role === "worker" && a.state === "done" && a.unread).sort((a, b) => b.updatedAt - a.updatedAt);
}

const dot = (a: Agent) => (needsYou(a) ? "red" : a.state === "working" || a.state === "starting" ? "blue" : a.state === "done" ? "green" : "grey");

function Person({ a, onOpen }: { a: Agent; onOpen: (id: string) => void }) {
  return (
    <li>
      <button onClick={() => onOpen(a.id)}>
        <i className={`dot ${dot(a)}`} />
        <b>{a.name}</b>
        <span>{a.state === "working" && a.activity ? a.activity : a.task || "No task yet"}</span>
      </button>
      {a.helpers.length > 0 && (
        <ul className="helpers">
          {a.helpers.map((h, i) => (
            <li key={i}>{h.task}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** A room's name, which you can click to rename, with controls to move or hide it. */
/** `back` and `on` are how far the rooms it would swap with are in the office's order, or null
 * where there's none: on the campus, the neighbouring studios in the same building. */
function RoomHeader({ room, count, back, on, dept, turn, picked }: { room: Room; count: number; back: number | null; on: number | null; dept: Dept; turn: Dept; picked: boolean }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(room.name);
  const save = () => {
    setEditing(false);
    if (value.trim() !== room.name) api.renameRoom(room.id, value.trim() === room.original ? "" : value);
  };
  if (editing)
    return (
      <form
        className="room-rename"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input
          autoFocus
          value={value}
          maxLength={40}
          aria-label={`Name for ${room.original}`}
          placeholder={room.original}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setValue(room.name);
              setEditing(false);
            }
          }}
        />
      </form>
    );
  return (
    <h3 className="room-head">
      <button
        className="room-name"
        onClick={() => {
          setValue(room.name);
          setEditing(true);
        }}
        title={room.name !== room.original ? `Rename (originally ${room.original})` : "Rename"}
      >
        {room.name}
      </button>
      <span className="room-tools">
        <select
          className="room-dept"
          value={picked ? dept : ""}
          onChange={(e) => api.setRoomStyle(room.id, e.target.value)}
          aria-label={`Department for ${room.name}`}
          title={`${deptDef(dept).name}: ${deptDef(dept).blurb}`}
        >
          <option value="">Auto: {deptDef(turn).short}</option>
          {DEPTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.short}
            </option>
          ))}
        </select>
        <button disabled={back === null} onClick={() => back !== null && api.moveRoom(room.id, back)} aria-label={`Move ${room.name} back`} title="Move back">
          ↑
        </button>
        <button disabled={on === null} onClick={() => on !== null && api.moveRoom(room.id, on)} aria-label={`Move ${room.name} on`} title="Move on">
          ↓
        </button>
        <button onClick={() => api.setRoomHidden(room.id, true)} title="Hide from the office (nothing changes in your terminal app)">
          Hide
        </button>
      </span>
      <span className="room-count">{count || ""}</span>
    </h3>
  );
}

function Team({ snap, onOpenAgent, onAddRoom }: { snap: Snapshot; onOpenAgent: (id: string) => void; onAddRoom: () => void }) {
  const ids = snap.rooms.map((r) => r.id);
  // What each room is, and what it would be if you put it back in the rotation.
  const depts = deptsFor(ids, snap.roomStyles);
  const turns = deptsFor(ids, {});
  // On the campus, rooms are listed by building, in the office's order within each.
  const campus = themeDef(snap.theme).campus;
  const order = new Map(ids.map((id, i) => [id, i]));
  const rooms = campus
    ? DEPTS.flatMap((d) => snap.rooms.filter((r) => depts.get(r.id) === d.id))
    : snap.rooms;
  const siblings = (room: Room) => (campus ? rooms.filter((r) => depts.get(r.id) === depts.get(room.id)) : rooms);
  const offset = (room: Room, k: number) => {
    const list = siblings(room);
    const other = list[list.indexOf(room) + k];
    return other ? order.get(other.id)! - order.get(room.id)! : null;
  };
  return (
    <aside className="team" aria-label="Team">
      {rooms.length === 0 && (
        <EmptyState kind="team" tone="glass">
          No studios yet. Add a room and hire your first agent there.
        </EmptyState>
      )}
      {rooms.map((room, i) => {
        const building = campus && (i === 0 || depts.get(rooms[i - 1].id) !== depts.get(room.id)) ? deptDef(depts.get(room.id)!).name : null;
        const people = snap.agents.filter((a) => a.role === "worker" && a.roomId === room.id);
        // Rooms with named areas list each area, then anyone working outside them.
        const groups: [string | null, Agent[]][] = room.areas.length
          ? [
              ...room.areas.map((ar) => [ar.name, people.filter((a) => a.area === ar.name)] as [string, Agent[]]),
              [null, people.filter((a) => !a.area || !room.areas.some((ar) => ar.name === a.area))],
            ]
          : [[null, people]];
        return (
          <section key={room.id}>
            {building && <h4 className="building-head">{building}</h4>}
            <RoomHeader
              room={room}
              count={people.length}
              back={offset(room, -1)}
              on={offset(room, 1)}
              dept={depts.get(room.id)!}
              turn={turns.get(room.id)!}
              picked={room.id in snap.roomStyles}
            />
            {people.length === 0 && <p className="nobody">No one yet</p>}
            {groups.map(([area, list]) =>
              list.length === 0 ? null : (
                <div key={area ?? "rest"} className="area-group">
                  {area && <AreaChip area={area} />}
                  <ul>
                    {list.map((a) => (
                      <Person key={a.id} a={a} onOpen={onOpenAgent} />
                    ))}
                  </ul>
                </div>
              ),
            )}
          </section>
        );
      })}
      {snap.saved.some((s) => !s.open) && (
        <section className="side-list">
          <h3>Saved sessions</h3>
          <ul>
            {snap.saved
              .filter((s) => !s.open)
              .map((s) => (
                <li key={s.id}>
                  <span className="side-text" title={s.name}>
                    <b>{s.name}</b>
                    <span>{snap.rooms.find((r) => r.id === s.roomId)?.name ?? ""}</span>
                  </span>
                  <button className="glass-btn" onClick={() => api.resumeSession(s.id)}>
                    Bring back
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
      {snap.hiddenRooms.length > 0 && (
        <section className="side-list">
          <h3>Hidden from the office</h3>
          <ul>
            {snap.hiddenRooms.map((r) => (
              <li key={r.id}>
                <span className="side-text" title={r.name}>
                  <b>{r.name}</b>
                </span>
                <button className="glass-btn" onClick={() => api.setRoomHidden(r.id, false)}>
                  Show
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button className="add-room" onClick={onAddRoom}>
        + Add a room
      </button>
    </aside>
  );
}

/** Floating controls over the office: counts, who needs you, the team list and the hand-off button. */
export function Hud({
  snap,
  needs,
  finished,
  team,
  onToggleTeam,
  onScreens,
  onOpenAgent,
  onOpenCos,
  onAddRoom,
  onSettings,
  onCharacters,
  onBook,
  onZoom,
  onPanels,
}: {
  snap: Snapshot;
  needs: Waiting[];
  finished: Agent[];
  team: boolean;
  onToggleTeam: () => void;
  onScreens: () => void;
  onOpenAgent: (id: string) => void;
  onOpenCos: () => void;
  onAddRoom: () => void;
  onSettings: () => void;
  onCharacters: () => void;
  /** Opens the Agency Book; left out while the game is off, which hides the button. */
  onBook?: () => void;
  /** Zoom in (1), out (−1), or fit the whole map to the window (0). */
  onZoom: (d: number) => void;
  /** The panels over the office (the inbox, the Team list) in CSS px of the window, for Fit. */
  onPanels?: (panels: { x: number; y: number; w: number; h: number }[]) => void;
}) {
  const [panel, setPanel] = useState<"usage" | "mcp" | null>(null);
  // Fit makes room for the inbox and the Team list (D36): their rectangles go to the world.
  // Each panel gives a way to measure it, not a rectangle: every report measures both again, so a
  // panel that only moved (the inbox is anchored right; a window resize moves it) is never stale.
  const sources = useRef<{ team: Measure | null; inbox: Measure | null }>({ team: null, inbox: null });
  const onPanelsRef = useRef(onPanels);
  onPanelsRef.current = onPanels;
  const refresh = useCallback(() => {
    const list = [sources.current.team?.(), sources.current.inbox?.()].filter((x): x is FitRect => !!x && x.w > 0 && x.h > 0);
    onPanelsRef.current?.(list);
  }, []);
  const setSource = useCallback(
    (k: "team" | "inbox", m: Measure | null) => {
      sources.current[k] = m;
      refresh();
    },
    [refresh],
  );
  useEffect(() => {
    window.addEventListener("resize", refresh);
    return () => window.removeEventListener("resize", refresh);
  }, [refresh]);
  useLayoutEffect(() => {
    const el = team ? document.querySelector<HTMLElement>("aside.team") : null;
    if (!el) {
      setSource("team", null);
      return;
    }
    setSource("team", () => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    const ro = new ResizeObserver(refresh);
    ro.observe(el);
    return () => {
      ro.disconnect();
      setSource("team", null);
    };
  }, [team, setSource, refresh]);
  const toggle = (p: "usage" | "mcp") => setPanel((cur) => (cur === p ? null : p));
  // The usage bar is always there; until Claude Code reports usage, it waits empty.
  const usage = snap.usage ?? { accounts: [], limits: null };
  const workers = snap.agents.filter((a) => a.role === "worker");
  const working = workers.filter((a) => a.state === "working").length;
  const routing = snap.requests.some(isBusy);
  const shown = snap.agents.filter((a) => a.screens.length).length;
  const earned = earnedCount(snap.game, ACHIEVEMENTS);

  // The bar stays on one line. When it's crowded (setup warnings, long account names, a narrow
  // window) it tightens in steps (styles.css, data-tight): 1 closer spacing and no account name,
  // 2 a star for the Achievements word, 3 the wordmark's star alone, 4 the usage chip may shrink.
  // Checked after every render and on resize.
  const bar = useRef<HTMLDivElement>(null);
  const [tight, setTight] = useState(0);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const fit = () => {
      for (let level = 0; level <= 4; level++) {
        el.dataset.tight = String(level);
        if (el.scrollWidth <= el.clientWidth || level === 4) {
          setTight(level);
          return;
        }
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });

  return (
    <>
      <div className="hud-top" data-tauri-drag-region ref={bar} data-tight={tight}>
        <span className="wordmark" data-tauri-drag-region title="IDOLVERSE">
          <svg className="wordmark-star" viewBox="0 0 7 7" width="14" height="14" aria-hidden="true" shapeRendering="crispEdges">
            <path d="M3 0h1v2h-1zM0 2h7v1h-7zM1 3h5v1h-5zM1 4h2v1h-2zM4 4h2v1h-2zM0 5h2v1h-2zM5 5h2v1h-2z" />
          </svg>
          <span className="wordmark-name">IDOLVERSE</span>
        </span>
        {needs.length > 0 && (
          <span className="chip status needs" data-tauri-drag-region>
            <i className="dot red" />
            {needs.length} {needs.length === 1 ? "needs" : "need"} you
          </span>
        )}
        <span className="chip status" data-tauri-drag-region>
          <i className="dot blue" />
          {working} working
        </span>
        {snap.setup.elsewhere.length > 0 && (
          <button
            className="bar-btn setup"
            onClick={() => api.setHost("builtin")}
            title={`${snap.setup.elsewhere.join(", ")} still running in the office's own terminals. Click to see them.`}
          >
            <i className="dot red" />
            {snap.setup.elsewhere.length} running in Built-in
          </button>
        )}
        <span className="spacer" data-tauri-drag-region />
        <ConnectionsButton servers={snap.mcp} open={panel === "mcp"} onToggle={() => toggle("mcp")} />
        <UsageButton usage={usage} open={panel === "usage"} onToggle={() => toggle("usage")} />
        {needsSetup(snap.setup) && (
          <button className="bar-btn setup" onClick={onSettings}>
            <i className="dot red" />
            Finish cmux setup
          </button>
        )}
        <button
          className={`bar-btn nav icon${snap.notifications ? " on" : ""}`}
          onClick={() => api.setNotifications(!snap.notifications)}
          aria-pressed={snap.notifications}
          title={snap.notifications ? "Notifications are on: click to mute" : "Notifications are off: click to turn on"}
        >
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M8 2.2a3.6 3.6 0 0 0-3.6 3.6v2.3L3 10.6h10l-1.4-2.5V5.8A3.6 3.6 0 0 0 8 2.2Z" />
            <path d="M6.4 12.4a1.7 1.7 0 0 0 3.2 0" />
            {!snap.notifications && <path d="M2.5 2.5l11 11" />}
          </svg>
          {snap.notifications ? "On" : "Off"}
        </button>
        <button className="bar-btn nav" onClick={onScreens} title="Every agent's screen, the ones that need you first (V)">
          Screens {shown > 0 && <span className="count">{shown}</span>} <kbd>V</kbd>
        </button>
        <button className={`bar-btn nav${team ? " on" : ""}`} onClick={onToggleTeam} aria-pressed={team} title="The team, room by room (T)">
          Team <kbd>T</kbd>
        </button>
        <button className="bar-btn nav" onClick={onCharacters} title="Who everyone looks like (C)">
          Characters <kbd>C</kbd>
        </button>
        {onBook && (
          <button
            className="bar-btn nav"
            onClick={onBook}
            title="The Agency Book: your Agency Firsts and the Concert Tour (J)"
            aria-label={`Achievements, ${earned} of ${ACHIEVEMENTS.length}`}
          >
            <span className="nav-word">Achievements</span>
            <svg className="nav-star" viewBox="0 0 7 7" width="12" height="12" aria-hidden="true" shapeRendering="crispEdges">
              <path d="M3 0h1v2h-1zM0 2h7v1h-7zM1 3h5v1h-5zM1 4h2v1h-2zM4 4h2v1h-2zM0 5h2v1h-2zM5 5h2v1h-2z" />
            </svg>
            <span className="count">
              {earned}/{ACHIEVEMENTS.length}
            </span>{" "}
            <kbd>J</kbd>
          </button>
        )}
        <button className="bar-btn nav icon square" onClick={onSettings} title="Settings" aria-label="Settings">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M3 4.5h10M3 8h10M3 11.5h10" />
            <circle cx="6" cy="4.5" r="1.4" />
            <circle cx="10.5" cy="8" r="1.4" />
            <circle cx="5" cy="11.5" r="1.4" />
          </svg>
        </button>
      </div>

      {team && <Team snap={snap} onOpenAgent={onOpenAgent} onAddRoom={onAddRoom} />}
      {panel === "usage" && (
        <UsagePanel
          usage={usage}
          agents={workers.length}
          midTask={[
            ...workers
              .filter((a) => a.state === "working" || a.state === "starting" || a.state === "waiting" || a.ask || a.helpers.length > 0)
              .map((a) => a.name),
            ...(snap.requests.some(isBusy) || snap.briefingBusy ? [snap.cosName] : []),
          ]}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "mcp" && <ConnectionsPanel servers={snap.mcp} onClose={() => setPanel(null)} />}

      {(needs.length > 0 || finished.length > 0) && (
        <Inbox snap={snap} needs={needs} finished={finished} onOpenAgent={onOpenAgent} onOpenCos={onOpenCos} onFitSource={(m) => setSource("inbox", m)} onFitChange={refresh} />
      )}

      <button className="handoff-btn" onClick={onOpenCos}>
        <Portrait who={{ name: snap.cosName, role: "cos" }} size={26} />
        <span>
          Hand off a task
          {routing ? (
            <em>{snap.cosName} is routing</em>
          ) : snap.briefing?.items.length ? (
            <em>
              {snap.briefing.items.length} {snap.briefing.items.length === 1 ? "thing" : "things"} from {snap.cosName}
            </em>
          ) : null}
        </span>
        <kbd>⌘K</kbd>
      </button>

      <div className="zoom" role="group" aria-label="Zoom">
        <button onClick={() => onZoom(1)} aria-label="Zoom in">
          +
        </button>
        <button onClick={() => onZoom(-1)} aria-label="Zoom out">
          −
        </button>
        <button className="zoom-fit" onClick={() => onZoom(0)} aria-label="Fit the whole map to the window" title="Fit to window">
          Fit
        </button>
      </div>
    </>
  );
}

/** How long the pointer rests on the slim inbox before it opens (so passing over it doesn't flicker). */
const HOVER_MS = 150;

/**
 * The "Needs you" / "Finished" inbox (D36). Slim by default: its heading with the counts and the
 * most urgent item. It opens to the full panel on a click, on Enter or Space on its heading, or when
 * the pointer rests on it; it closes on leaving (if the pointer opened it), on Escape, or on its
 * heading again. Open or not, it's UI state only.
 *
 * `onFitSource` gets a way to measure it for Fit, and `onFitChange` is called when that changes.
 * While the pointer has it open it measures at its last slim or pinned height, so Fit doesn't move
 * the campus under the mouse.
 */
function Inbox({
  snap,
  needs,
  finished,
  onOpenAgent,
  onOpenCos,
  onFitSource,
  onFitChange,
}: {
  snap: Snapshot;
  needs: Waiting[];
  finished: Agent[];
  onOpenAgent: (id: string) => void;
  onOpenCos: () => void;
  onFitSource: (m: Measure | null) => void;
  onFitChange: () => void;
}) {
  const [open, setOpen] = useState<null | "hover" | "pinned">(null);
  const ref = useRef<HTMLElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const bodyId = useId();
  const hovered = useRef(false);
  // The height Fit counts: the card's own, except while the pointer has it open.
  const fitH = useRef(0);
  const openRef = useRef(open);
  openRef.current = open;
  const fit = useRef({ onFitSource, onFitChange });
  fit.current = { onFitSource, onFitChange };
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    fit.current.onFitSource(() => {
      const r = el.getBoundingClientRect();
      if (openRef.current !== "hover") fitH.current = r.height;
      return { x: r.left, y: r.top, w: r.width, h: fitH.current };
    });
    const ro = new ResizeObserver(() => openRef.current !== "hover" && fit.current.onFitChange());
    ro.observe(el);
    return () => {
      ro.disconnect();
      fit.current.onFitSource(null);
    };
  }, []);
  // Opening or closing by click or keys changes the room Fit makes; the pointer's doesn't.
  useLayoutEffect(() => {
    if (open !== "hover") fit.current.onFitChange();
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // A mouse click on the heading closes it if it's open at all (so a hover-opened card closes, and
  // the campus doesn't move under the mouse); Enter or Space pins it open, or closes a pinned one.
  const toggle = (e: MouseEvent) => {
    const byKeys = e.detail === 0;
    setOpen((o) => (byKeys ? (o === "pinned" ? null : "pinned") : o ? null : "pinned"));
  };
  const collapse = () => {
    // Focus inside stays inside: it goes back to the heading rather than into the page.
    const el = ref.current;
    if (el?.contains(document.activeElement)) el.querySelector<HTMLButtonElement>(".inbox-toggle")?.focus();
    setOpen(null);
  };
  const first = needs[0] ?? null;
  const done = first ? null : (finished[0] ?? null);

  const needsItem = (w: Waiting) =>
    w.kind === "cos" ? (
      <li key={w.req.id}>
        <button onClick={onOpenCos}>
          <Portrait who={{ name: snap.cosName, role: "cos" }} tone="red" />
          <span className="who">
            <b>{snap.cosName}</b>
            <span>{w.req.question || "Where should this go?"}</span>
          </span>
        </button>
      </li>
    ) : (
      <li key={w.agent.id}>
        <button onClick={() => onOpenAgent(w.agent.id)}>
          <Portrait who={w.agent} tone="red" />
          <span className="who">
            <b>
              {w.agent.name} <em>{w.room}</em>
            </b>
            <span>{w.agent.brief?.headline || w.agent.task}</span>
          </span>
        </button>
      </li>
    );
  const finishedItem = (a: Agent) => (
    <li key={a.id}>
      <button onClick={() => onOpenAgent(a.id)}>
        <Portrait who={a} tone="green" />
        <span className="who">
          <b>
            {a.name} <em>{where(snap, a)}</em>
          </b>
          <span>{a.brief?.headline || a.task}</span>
        </span>
      </button>
    </li>
  );
  const markAll = (
    <button className="link-btn" onClick={() => finished.forEach((a) => api.markSeen(a.id))}>
      Mark all read
    </button>
  );

  return (
    <aside
      ref={ref}
      className={`waiting${open ? " open" : " slim"}`}
      aria-label="Needs you"
      onMouseEnter={() => {
        hovered.current = true;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setOpen((o) => o ?? "hover"), HOVER_MS);
      }}
      onMouseLeave={() => {
        hovered.current = false;
        window.clearTimeout(timer.current);
        // Opened by the pointer, it closes when the pointer leaves, unless you're working in it.
        if (open === "hover" && !ref.current?.contains(document.activeElement)) setOpen(null);
      }}
      onBlur={(e) => {
        // Focus leaving a pointer-opened card that the pointer has left too closes it.
        if (open === "hover" && !hovered.current && !ref.current?.contains(e.relatedTarget as Node | null)) setOpen(null);
      }}
      onClick={(e) => {
        // A click on the card (not on one of its buttons) opens it.
        if (!(e.target as Element).closest("button")) setOpen("pinned");
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          collapse();
        }
      }}
    >
      <h2>
        <button className="inbox-toggle" aria-expanded={!!open} aria-controls={bodyId} onClick={toggle}>
          {needs.length > 0 && <span>Needs you · {needs.length}</span>}
          {finished.length > 0 && (!open || !needs.length) && <span className={needs.length ? "inbox-also" : ""}>Finished · {finished.length}</span>}
          <svg className="inbox-chev" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
            <path d="M2 3.5l3 3 3-3" />
          </svg>
        </button>
        {needs.length > 0 && <kbd>N</kbd>}
        {open && !needs.length && markAll}
      </h2>
      <div id={bodyId}>
        {!open ? (
          <ul>{first ? needsItem(first) : done && finishedItem(done)}</ul>
        ) : (
          <>
            {needs.length > 0 && (
              <>
                <ul>{needs.slice(0, 5).map(needsItem)}</ul>
                {needs.length > 5 && <p className="more">{needs.length - 5} more</p>}
              </>
            )}
            {finished.length > 0 && (
              <>
                {needs.length > 0 && (
                  <h2 className="sub">
                    Finished
                    {markAll}
                  </h2>
                )}
                <ul>{finished.slice(0, 3).map(finishedItem)}</ul>
                {finished.length > 3 && <p className="more">{finished.length - 3} more</p>}
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
