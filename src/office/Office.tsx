import { useCallback, useEffect, useRef, useState } from "react";
import { Snapshot, api } from "../api";
import { deptsFor } from "../campus/departments";
import type { AreaId, StopId } from "../game/achievements";
import { fullLineUp } from "../game/stops";
import { seasonArrivals } from "../campus/season";
import type { Outlook } from "./weather";
import { themeDef } from "../themes";
import { Focus, World } from "./world";

function readHintSeen() {
  try {
    return localStorage.getItem("office-hint") === "1";
  } catch {
    return false;
  }
}

/** The canvas office. Dialogs and the HUD live in App; this owns the world and the "E to talk" prompt. */
export function Office({
  snap,
  selected,
  travel,
  cosState,
  look,
  dialogOpen,
  onWorld,
  onOpenAgent,
  onOpenCos,
  onHire,
  onAddRoom,
  onBook,
  onStaff,
  onDecor,
}: {
  snap: Snapshot;
  selected: string | null;
  travel: { id: string; n: number } | null;
  cosState: "idle" | "busy" | "asking" | "brief";
  /** The season, event and weather now (App works it out from the date and Settings). */
  look: Outlook;
  dialogOpen: boolean;
  onWorld: (w: World) => void;
  onOpenAgent: (id: string) => void;
  onOpenCos: () => void;
  onHire: (roomId: string, roomName: string, slot: number) => void;
  onAddRoom: (dept?: string) => void;
  onBook: () => void;
  onStaff: (id: string) => void;
  /** E at a decoration spot: the picker for it. */
  onDecor: (spot: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const [focus, setFocus] = useState<Focus>(null);
  const [hint, setHint] = useState(!readHintSeen());
  const [gameError, setGameError] = useState<string | null>(null);
  const game = snap.game ?? null;
  const gameRef = useRef(game);
  gameRef.current = game;
  const campus = themeDef(snap.theme).campus;

  // Open house: each campus area is reported the first time you step into it this session, unless
  // the game is off or it's already counted. Background bookkeeping, so a failure is only logged.
  const area = useRef<AreaId | null>(null);
  const reported = useRef(new Set<string>());
  const visit = useCallback((a: AreaId | null) => {
    area.current = a;
    const g = gameRef.current;
    if (!a || !g || g.mode === "off" || g.visited.includes(a) || reported.current.has(a)) return;
    reported.current.add(a);
    api.gameEvent("visit", a).catch((e) => console.warn(`Couldn't record the visit to ${a}:`, e));
  }, []);
  const perform = useCallback((stop: StopId) => {
    setGameError(null);
    api.gameEvent("perform", stop).catch((e) => setGameError(`The show went on, but it couldn't be saved: ${e}`));
  }, []);
  useEffect(() => {
    if (!gameError) return;
    const t = setTimeout(() => setGameError(null), 6000);
    return () => clearTimeout(t);
  }, [gameError]);

  const cb = useRef({ onOpenAgent, onOpenCos, onHire, onAddRoom, onBook, onStaff, onDecor, visit, perform });
  cb.current = { onOpenAgent, onOpenCos, onHire, onAddRoom, onBook, onStaff, onDecor, visit, perform };

  useEffect(() => {
    const w = new World(host.current!, {
      onFocus: setFocus,
      onOpen: (id) => cb.current.onOpenAgent(id),
      onCos: () => cb.current.onOpenCos(),
      onHire: (roomId, roomName, slot) => cb.current.onHire(roomId, roomName, slot),
      onAddRoom: (dept) => cb.current.onAddRoom(dept),
      onBook: () => cb.current.onBook(),
      onPerform: (stop) => cb.current.perform(stop),
      onArea: (a) => cb.current.visit(a),
      onStaff: (id) => cb.current.onStaff(id),
      onDecor: (spot) => cb.current.onDecor(spot),
    });
    world.current = w;
    onWorld(w);
    return () => w.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    world.current?.setData(snap.rooms, snap.agents, snap.cosName, selected, cosState, snap.roomStyles);
  }, [snap, selected, cosState]);

  // What stands in the decoration spots; only a change redraws the furniture.
  useEffect(() => {
    world.current?.setDecor(snap.wardrobe?.decor);
  }, [snap]);

  useEffect(() => {
    if (travel) world.current?.goTo(travel.id);
  }, [travel]);

  // A new season or event (a new day, even with no new snapshot): the campus dresses again, once.
  useEffect(() => {
    world.current?.refreshScene();
  }, [look.scene?.season, look.scene?.event]);

  // What falls outdoors; only a change redraws.
  useEffect(() => {
    world.current?.setWeather(look.weather, look.density);
  }, [look.weather, look.density]);

  // An event's decorations arrive the first time the app is open during it (D44): in every game
  // mode and every theme, silently (no toast). Asked once per event a session; the backend checks
  // the date. A failure only means they arrive next time, so it's logged rather than shown.
  const arrivals = useRef(
    seasonArrivals((ev, date) => {
      api.seasonArrived(ev, date).catch((e) => console.warn(`Couldn't bring in the ${ev} decorations; they'll come next time:`, e));
    }),
  );
  useEffect(() => arrivals.current(look.event, look.date, game), [look.event, look.date, game]);

  useEffect(() => {
    world.current?.setGame(game);
    // Turned back on while standing somewhere new: count it now.
    if (game && game.mode !== "off") visit(area.current);
  }, [game, visit]);

  // Full line-up: a studio in all four department buildings, reported once a session.
  const lineup = useRef(false);
  useEffect(() => {
    if (!game || game.mode === "off" || !campus || lineup.current || game.milestones["full-line-up"] != null) return;
    if (!fullLineUp(deptsFor(snap.rooms.map((r) => r.id), snap.roomStyles).values())) return;
    lineup.current = true;
    api.gameEvent("lineup", "").catch((e) => console.warn("Couldn't record the full line-up:", e));
  }, [game, campus, snap.rooms, snap.roomStyles]);

  useEffect(() => world.current?.setDialogOpen(dialogOpen), [dialogOpen]);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => {
      setHint(false);
      try {
        localStorage.setItem("office-hint", "1");
      } catch {
        /* private window: the hint just shows again next time */
      }
    }, 12000);
    return () => clearTimeout(t);
  }, [hint]);

  const prompt =
    focus?.kind === "agent"
      ? `Talk to ${focus.name}`
      : focus?.kind === "cos"
        ? `Hand ${focus.name} a task`
        : focus?.kind === "hire"
          ? `Hire someone for ${focus.roomName}`
          : focus?.kind === "addroom"
            ? focus.deptName
              ? `Add a studio to ${focus.deptName}`
              : "Add a room"
            : focus?.kind === "perform"
              ? `Perform: ${focus.name}`
              : focus?.kind === "book"
                ? "Open the Agency Book"
                : focus?.kind === "staff"
                  ? `Talk to the ${focus.name}`
                  : focus?.kind === "decor"
                    ? "Decorate this spot"
                    : null;

  return (
    <div className="office">
      <div ref={host} className="canvas-host" />
      {/* The first-run hint sits at the bottom centre, off the campus, and gives way to the E prompt. */}
      {hint && !dialogOpen && !prompt && focus?.kind !== "performing" && (
        <p className="hint">Walk with WASD or a click, scroll to look around. Press E beside someone to talk.</p>
      )}
      {prompt && !dialogOpen && (
        <div className="prompt" aria-live="polite">
          <kbd>E</kbd>
          {prompt}
        </div>
      )}
      {focus?.kind === "performing" && !dialogOpen && (
        <div className="prompt" aria-live="polite">
          <kbd>Esc</kbd>
          {`On stage: ${focus.name}. Walk or press Esc to stop.`}
        </div>
      )}
      {/* Always present, so the message is announced when it appears. */}
      <p className={gameError ? "prompt game-error" : "sr-only"} role="status">
        {gameError ?? ""}
      </p>
    </div>
  );
}
