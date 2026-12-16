// The walkable pixel office: a 2D canvas world built from the live snapshot. It redraws every
// frame only while something moves, and drops to a slow tick when the office is quiet.

import { type Agent, type AgentState, type GameView, type Room, areaColor } from "../api";
import { FIT, Layout, PITCH, type Rect, RoomBox, ZOOM_LEVELS, fitView, layoutOffice, zoomScale, zoomStep } from "./layout";
import { themeDef } from "../themes";
import { STATUS } from "../themes/status";
import { type Dept, deptDef, deptsFor } from "../campus/departments";
import { AMENITY, CT, type CampusLayout, campusLayout } from "../campus/layout";
import type { Weather } from "../campus/season-art";
import { drawWeather } from "../campus/weather-art";
import { type Shown, applyDecor, decorKey, decorNear } from "../campus/decor";
import { decorSprite, plushSprite, posterSprite } from "../campus/decor-art";
import { pixelText } from "../campus/font";
import { characterOf, framesFor, helperFrames as dressHelper, helperLookId, lookId } from "../characters/looks";
import { STAFF, HELPERS_SHOWN, type StaffId, type StaffPlacement, isStaff, kindLabel, staffAtDesks, staffDef, staffSpots, staffWho } from "../game/staff";
import { type Character, character, charactersGeneration, frameTop, spriteFrames, spritePortrait } from "../characters/registry";
import { type Emote, EMOTE_MS, ZZZ_AFTER_MS, emoteFor, emotePhase, idleFrame, resting, seedOf } from "../characters/expressions";
import { NavGrid, navFor } from "./nav";
import { bulbGlow, emoteSprite, garlandStar, lampGlow, musicNote, plateColours, skyArt, spotlightBeam, tourMark, trophyCaseArt } from "../campus/art";
import { type AreaId, FIRSTS, STOP_INFO, type StopId, TOUR, earnedCount, isCity, stopsDone } from "../game/achievements";
import { type PerformSpot, areaAt, caseSpot, performSpots, trophyCases } from "../game/stops";
import { Dir, Frames, P, SCREEN, TILE, canvas, chairSprite, currentTheme, deskSprite, floorLayer, outlined, propSprite, scene, sceneKey } from "./art";

export type Focus =
  | { kind: "agent"; id: string; name: string }
  | { kind: "cos"; name: string }
  | { kind: "hire"; roomId: string; roomName: string; slot: number }
  /** The add-a-room plot; on the campus, a department building's plot for a new studio. */
  | { kind: "addroom"; dept?: string; deptName?: string }
  /** A Concert Tour stop: E plays a show there. */
  | { kind: "perform"; stop: StopId; name: string }
  /** On stage: walking or Esc ends the show. */
  | { kind: "performing"; name: string }
  /** A lobby trophy case: E opens the Agency Book. */
  | { kind: "book" }
  /** One of the agency staff at their spot: E opens their card. */
  | { kind: "staff"; id: StaffId; name: string }
  /** A decoration spot on the campus (D42): E opens the picker for it. */
  | { kind: "decor"; spot: string; name: string }
  | null;

export interface WorldEvents {
  onFocus(f: Focus): void;
  onOpen(agentId: string): void;
  onCos(): void;
  onHire(roomId: string, roomName: string, slot: number): void;
  onAddRoom(dept?: string): void;
  /** E at a trophy case. */
  onBook(): void;
  /** A show started at a tour stop. */
  onPerform(stop: StopId): void;
  /** You stepped into a campus area (or out of them all, null). */
  onArea(area: AreaId | null): void;
  /** E beside (or a click on) one of the agency staff. */
  onStaff(id: StaffId): void;
  /** E at a decoration spot. */
  onDecor?(spot: string): void;
}

/** A person's figure on a card, by whose it is (drawn live, as they look now) or a fixed frame. */
type Cutout = { x: number; y: number; who: "you" | "cos" } | { x: number; y: number; img: HTMLCanvasElement };

/** Characters' portraits as canvases for posters, by character generation and id. Decoded from
 * the gallery's own data URL, so they arrive a moment later: null while loading or if it failed. */
const PORTRAITS = new Map<string, HTMLCanvasElement | "loading" | "failed">();
/** The character generation PORTRAITS holds, and how many portraits have finished decoding: part
 * of every World's decoration key, so any World (not only the one that asked) redraws with them. */
let portraitsGen = -1;
let portraitsDecoded = 0;

/** How long a show at a tour stop lasts. */
const SHOW_MS = 5000;

type Pose = "stand" | "sit" | "wave";

/** How long an idle stretch lasts before its zzz. Always ZZZ_AFTER_MS in the app; only the design
 * preview's `&life` shortens it (through zzzAfterForPreview), so the zzz can be seen there. */
let zzzAfter = ZZZ_AFTER_MS;
/** Preview only: shorten the wait before a zzz (ms). Never called by the app. */
export function zzzAfterForPreview(ms: number) {
  zzzAfter = Math.max(1, ms);
}

/**
 * Preview only (`&bench`): times `n` idle frames of the world on screen with each weather given
 * (null: none), so the cost of weather can be measured. Never called by the app.
 */
let liveWorld: World | null = null;
export function benchForPreview(kinds: (Weather | null)[], density: "gentle" | "full", n: number): Record<string, number> | null {
  const w = liveWorld as unknown as { draw(now: number, moving: boolean): void; setWeather: World["setWeather"]; weather: unknown; weatherDrawn: number } | null;
  if (!w) return null;
  const was = w.weather as { kind: Weather; density: "gentle" | "full" } | null;
  const out: Record<string, number> = {};
  for (const k of kinds) {
    w.setWeather(k, density);
    let now = performance.now();
    for (let i = 0; i < 10; i++) w.draw((now += 250), false);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) w.draw((now += 250), false);
    out[k ?? "none"] = (performance.now() - t0) / n;
    out[`${k ?? "none"} particles`] = k ? w.weatherDrawn : 0;
  }
  w.setWeather(was?.kind ?? null, was?.density ?? null);
  return out;
}

class Walker {
  x = 0;
  y = 0;
  dir: Dir = "down";
  path: { x: number; y: number }[] = [];
  onArrive: (() => void) | null = null;
  t = Math.random() * 10;
  home = { x: 0, y: 0, dir: "down" as Dir, pose: "stand" as Pose };
  /** Their own beat for breathing and blinking (residents get one from their agent's id). */
  seed = Math.floor(Math.random() * 0x7fffffff);
  constructor(
    public frames: Frames,
    public speed = 3.2,
  ) {}

  get walking() {
    return this.path.length > 0;
  }

  walkTo(path: { x: number; y: number }[], done?: () => void) {
    this.path = path.slice();
    this.onArrive = done ?? null;
  }

  step(dt: number): boolean {
    if (!this.path.length) return false;
    const p = this.path[0];
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const d = Math.hypot(dx, dy);
    const m = this.speed * dt;
    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    if (d <= m) {
      this.x = p.x;
      this.y = p.y;
      this.path.shift();
      if (!this.path.length) {
        const cb = this.onArrive;
        this.onArrive = null;
        cb?.();
      }
    } else {
      this.x += (dx / d) * m;
      this.y += (dy / d) * m;
    }
    return true;
  }

  /** Their figure now. Standing still they breathe and blink on their own beat at time `now` (ms);
   * with `now` null (Reduce Motion, or measuring where their head is) they hold the plain frame. */
  image(moving: boolean, now: number | null = null): HTMLCanvasElement {
    if (moving) return this.frames[`${this.dir}-${[1, 0, 2, 0][Math.floor(this.t * 8) % 4]}`];
    const pose = this.home.pose;
    if (pose === "sit") return this.frames[`sit-${Math.floor(this.t * 7) % 2}`];
    if (pose === "wave") return this.frames[`wave-${Math.floor(this.t * 3) % 2}`];
    const still = this.frames[`${this.dir}-0`];
    if (now === null) return still;
    const f = idleFrame(now, this.seed);
    return f === "0" ? still : (this.frames[`${this.dir}-${f}`] ?? still);
  }
}

interface Resident {
  agent: Agent;
  w: Walker;
  /** What they were drawn as, so a new character or theme redraws them. */
  look: string;
  roomId: string;
  slot: number;
  leaving: boolean;
}

/** The white card edge round each standee, by the figure it was cut for. */
const STANDEE_EDGES = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
let DESK = outlined(deskSprite());
let CHAIR = outlined(chairSprite());
// The theme the desks and chairs above were painted in.
let furnished = currentTheme();
/** The top and bottom bars over the world, in CSS px: the map fits between them. */
const BARS = { top: 40, bottom: 64 };
const FONT = "'Archivo Variable', -apple-system, sans-serif";
/** A box in CSS px. */
type Box = { x0: number; y0: number; x1: number; y1: number };

/** The top for a label w × h at (x, top), hung over a doorway whose row starts at `door` (CSS px,
 * `tile` px a tile), that clears anyone standing in that doorway by sitting on the wall just above
 * their head. People elsewhere (at a desk behind the wall) don't move it. */
function liftOver(x: number, top: number, w: number, h: number, bodies: Box[], door: number, tile: number): number {
  let t = top;
  for (const b of bodies)
    if (b.y1 > door - 2 && b.y1 < door + 1.5 * tile && x < b.x1 && b.x0 < x + w && t < b.y1 && b.y0 < t + h) t = Math.min(t, b.y0 - h - 2);
  return t;
}

/** Names of the buildings' own spaces (Vocal Booths and the like), which hang on plates. */
const AMENITY_NAMES = new Set(Object.values(AMENITY).map((a) => a.name));

/** The activity wall's three counts, in the shared status colours. */
const WALL_KINDS = [
  { color: STATUS.working, is: (s: string) => s === "working" || s === "starting" },
  { color: STATUS.needs, is: (s: string) => s === "needs_you" || s === "waiting" },
  { color: STATUS.done, is: (s: string) => s === "done" },
];

type Dressed = { frames: Frames; sprite: boolean };
/** Helpers' and staff's frames, by who they are and what they look like now; pruned in setData. */
const helperFrames = new Map<string, Dressed>();
const helperKey = (agent: string, i: number) => `${agent}:${i}:${helperLookId(agent, i)}`;
/** A helper who isn't one of the staff: an unworn pack character, or a small drawn figure. */
function helperLook(agent: string, i: number): Dressed {
  const k = helperKey(agent, i);
  if (!helperFrames.has(k)) helperFrames.set(k, dressHelper(agent, i));
  return helperFrames.get(k)!;
}
const staffKeyFor = (id: string) => `staff:${id}:${lookId(staffWho(id))}`;
/** One of the staff, in their own character wherever they are. */
function staffLook(id: string): Dressed {
  const k = staffKeyFor(id);
  if (!helperFrames.has(k)) helperFrames.set(k, { frames: framesFor(staffWho(id)), sprite: !!characterOf(staffWho(id)) });
  return helperFrames.get(k)!;
}

/** Where a desk's helpers stand, in the gaps between desks (two tiles wide, room for one person):
 * the desk's own gap on the right, then the left one, then further back on the right, where their
 * tag goes over their head to stay clear of the agent's caption. While the agent stands up to wave
 * (in the right-hand gap) the helpers keep to the left and the back. */
type HelperSpot = { dx: number; dy: number; tagAbove?: boolean };
const HELPER_SPOTS: HelperSpot[] = [
  { dx: 2.95, dy: 1.2 },
  { dx: -0.95, dy: 1.2 },
  { dx: 2.95, dy: 2.55, tagAbove: true },
];
const HELPER_SPOTS_WAVING: HelperSpot[] = [
  { dx: -0.95, dy: 1.2 },
  { dx: -0.95, dy: 2.55, tagAbove: true },
  { dx: 3.05, dy: 2.6, tagAbove: true },
];

const STAFF_IDS = STAFF.map((s) => s.id);

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable);

export class World {
  private cv = document.createElement("canvas");
  private g = this.cv.getContext("2d")!;
  private layout: Layout | null = null;
  private floor: HTMLCanvasElement | null = null;
  private nav: NavGrid | null = null;
  private residents = new Map<string, Resident>();
  private slotOf = new Map<string, { roomId: string; slot: number }>();
  private player = new Walker(framesFor("you"), 7);
  private playerLook = lookId("you");
  private theme = currentTheme();
  /** The theme, season and event the floor and furniture were last dressed for (D42). */
  private sceneAt = sceneKey();
  /** What falls outdoors, and how much (D42); null: nothing, at no cost. */
  private weather: { kind: Weather; density: "gentle" | "full" } | null = null;
  /** The open-air tiles (lawn, paths, terrace) as a few rectangles, per layout; and the same in
   * device px for the view they were last placed for. */
  private outdoor: { l: Layout; tiles: Rect[] } | null = null;
  private outdoorView: { l: Layout; s: number; scaled: Rect[]; pool: Rect[]; rects: Rect[] } | null = null;
  /** Particles in the last frame drawn (for the preview's measurements). */
  weatherDrawn = 0;
  private depts = new Map<string, Dept>();
  private deptKey = "";
  private signs: NonNullable<Layout["signs"]> = [];
  private keys = new Set<string>();
  /** A level in ZOOM_LEVELS, or FIT: the whole map in the window (how the world opens). */
  private zoom = FIT;
  private cosState: "idle" | "busy" | "asking" | "brief" = "idle";
  private cam = { x: 0, y: 0 };
  private focus: Focus = null;
  private focusKey = "";
  private selected: string | null = null;
  private cosId: string | null = null;
  private first = true;
  private raf = 0;
  private last = performance.now();
  private lastDraw = 0;
  private dirty = true;
  private cssW = 1;
  private cssH = 1;
  private dpr = 0;
  private disposers: (() => void)[] = [];
  private props: { y: number; img: HTMLCanvasElement; x: number; top: number; trophy: "firsts" | "tour" | null }[] = [];
  /** The layout as the theme dressed it, before decorations: stops, staff and walking use this. */
  private look: Layout | null = null;
  /** What stands in each decoration spot (`wardrobe.decor`), and the key it was last furnished for. */
  private decor: Record<string, string> = {};
  private decorAt = "";
  /** Standees on the campus: the fan corner's, and any characters standing in decoration spots. */
  private cutouts: Cutout[] = [];
  /** Where lamps light the ground (the foot of each lamp post or lamp), in art pixels. */
  private lampSpots: { x: number; y: number }[] = [];
  /** Each string-light bulb, in art pixels, and its index along its string (for the twinkle). */
  private bulbs: { x: number; y: number; k: number }[] = [];
  /** A garland of stars between the photo arch and the stage (C6): the string's pixels and each star's centre. */
  private garland: { img: HTMLCanvasElement; x: number; y: number } | null = null;
  /** Plate text cut to fit, and its width, by size, room and text: measured once, not every frame. */
  private plateFit = new Map<string, { t: string; w: number }>();
  /** Put the camera straight on its target next frame (a refit under Reduce Motion). */
  private snapCam = false;
  /** Panels over the office (the inbox, the Team list), in CSS px of the window: Fit makes room for them. */
  private panels: Rect[] = [];
  /** The panels in the fit area's own CSS px, with a small gap round each so the map doesn't touch them. */
  private fitPanels: Rect[] = [];
  /** The fit for the current window, map and panels: cleared by resize(), setPanels() and rebuild(). */
  private fitMemo: { scale: number; rect: Rect } | null = null;
  /** The map size and scale last drawn, so a refit only eases from something that was on screen. */
  private drawn: { w: number; h: number; scale: number } | null = null;
  /** The fitted scale on screen, which steps toward the fit when a panel opens or closes (null: the fit itself). */
  private fitShown: number | null = null;
  /** Compact name tags' widths, by name. */
  private tagW = new Map<string, number>();
  /** The agency game, as the last snapshot had it. */
  private game: GameView | null = null;
  /** Where to perform at each tour stop, and the lobby's trophy cases (Firsts, then Tour). */
  private spots: PerformSpot[] = [];
  private cases: { x: number; y: number }[] = [];
  /** The show you're putting on, if any. */
  private show: { stop: StopId; x: number; y: number; start: number } | null = null;
  private area: AreaId | null = null;
  /** The agency staff at their spots, on the campus; and those out helping at someone's desk. */
  private staff: { id: StaffId; w: Walker; look: string }[] = [];
  private atDesk = new Map<StaffId, StaffPlacement>();
  /** Where those out helping stand beside a desk, this frame. */
  private deskStaff: { id: StaffId; x: number; y: number }[] = [];
  private waitingRooms = new Set<string>();
  private dialogOpen = false;
  private hold: { x: number; y: number } | null = null;
  /** How far you've scrolled the view away from yourself, in tiles. Walking snaps it back. */
  private pan = { x: 0, y: 0 };
  private calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** The emote over each person's head ("you" for the player, "cos" for the chief of staff), and
   * when it popped (performance.now() ms). At most one each; a newer one replaces the older. */
  private emotes = new Map<string, { emote: Emote; start: number }>();
  /** Each agent's state in the last snapshot, so only changes seen while the app is open fire. */
  private prevState = new Map<string, AgentState>();
  /** Each resting agent's current resting stretch (D40: idle, or done and read): the state it's in,
   * when it began, and whether its zzz has shown. */
  private idleSince = new Map<string, { state: AgentState; since: number; zzz: boolean }>();
  /** When the tick last looked for idle stretches due a zzz (about once a second). */
  private zzzChecked = 0;

  constructor(
    private host: HTMLElement,
    private ev: WorldEvents,
  ) {
    host.appendChild(this.cv);
    liveWorld = this;
    this.listen(window, "keydown", (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(k)) {
        this.keys.add(k);
        this.player.path = [];
        this.dirty = true;
        if (k.startsWith("arrow")) e.preventDefault();
      }
      if (k === "e") this.interact();
      if (k === "escape" && this.show) this.endShow();
      if (k === "=" || k === "+") this.setZoom(1);
      if (k === "-") this.setZoom(-1);
    });
    this.listen(window, "keyup", (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase()));
    this.listen(window, "blur", () => this.keys.clear());
    // Scroll looks around; pinch (which arrives as ctrl+wheel) zooms.
    let pinch = 0;
    this.listen(this.cv, "wheel", (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey) {
        pinch += e.deltaY;
        if (Math.abs(pinch) > 24) {
          this.setZoom(pinch > 0 ? -1 : 1);
          pinch = 0;
        }
        return;
      }
      const per = (this.scale() / this.dpr) * TILE;
      const p = this.hold ?? this.pan;
      p.x += e.deltaX / per;
      p.y += e.deltaY / per;
      this.dirty = true;
    });
    this.listen(this.cv, "click", (e: MouseEvent) => this.click(e));
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    this.disposers.push(() => ro.disconnect());
    this.resize();
    document.fonts?.ready.then(() => {
      this.plateFit.clear();
      this.tagW.clear();
      this.dirty = true;
    });
    this.raf = requestAnimationFrame(this.tick);
  }

  private listen(t: EventTarget, type: string, fn: (e: any) => void) {
    const opts = type === "wheel" ? { passive: false } : undefined;
    t.addEventListener(type, fn, opts);
    this.disposers.push(() => t.removeEventListener(type, fn));
  }

  /** A card sits over the office without moving it; scrolling still looks around underneath. */
  setDialogOpen(open: boolean) {
    if (open !== this.dialogOpen) this.dirty = true;
    if (open && !this.hold) this.hold = { ...this.cam };
    if (!open && this.hold) {
      this.pan.x = this.hold.x - this.player.x;
      this.pan.y = this.hold.y - this.player.y;
      this.hold = null;
    }
    this.dialogOpen = open;
  }


  /** The agency game: trophies, tour marks and whether you can perform. */
  setGame(game: GameView | null) {
    this.game = game;
    if (!this.playable()) this.endShow();
    this.dirty = true;
  }

  /**
   * What stands in the decoration spots. Only a change (or a character collection read again)
   * redraws the furniture, once: never per frame, and the map, nav and stops stay as they are.
   */
  setDecor(decor: Record<string, string> | null | undefined) {
    this.decor = decor ?? {};
    if (this.decorKeyNow() === this.decorAt) return;
    this.furnish();
    this.dirty = true;
  }

  /**
   * What falls outdoors, and how much (D42): null for nothing, which costs nothing. Only a change
   * redraws; weather never asks for frames of its own; it steps with the quiet tick.
   */
  setWeather(kind: Weather | null, density: "gentle" | "full" | null) {
    const next = kind && kind !== "clear" && density ? { kind, density } : null;
    if (next?.kind === this.weather?.kind && next?.density === this.weather?.density) return;
    this.weather = next;
    this.dirty = true;
  }

  /**
   * Dresses the campus again if the season or event changed since it was last dressed (App works
   * the scene out on every snapshot and every 30 s, so a new day is seen even when nothing else
   * changes). Rebuilds once; the same scene does nothing.
   */
  refreshScene() {
    if (!this.layout || currentTheme() !== this.theme || sceneKey() === this.sceneAt) return;
    this.rebuild(this.layout);
    this.dirty = true;
  }

  /** The open-air tiles of a layout as rectangles: each row's runs of lawn, path and terrace, with
   * runs that line up row after row merged, so a campus is a few dozen rects. Never inside a
   * building (their floors are other tiles). */
  private outdoorTiles(l: Layout): Rect[] {
    if (this.outdoor?.l === l) return this.outdoor.tiles;
    const open = (t: number) => t === CT.GRASS || t === CT.PATH || t === CT.DECK;
    const out: Rect[] = [];
    let above = new Map<string, Rect>();
    for (let j = 0; j < l.h; j++) {
      const row = new Map<string, Rect>();
      for (let i = 0; i < l.w; ) {
        if (!open(l.tiles[j * l.w + i])) {
          i++;
          continue;
        }
        const i0 = i;
        while (i < l.w && open(l.tiles[j * l.w + i])) i++;
        const k = `${i0}:${i}`;
        let r = above.get(k);
        if (r) r.h++;
        else out.push((r = { x: i0, y: j, w: i - i0, h: 1 }));
        row.set(k, r);
      }
      above = row;
    }
    this.outdoor = { l, tiles: out };
    return out;
  }

  /**
   * The open-air rectangles on screen, in device px, for a view (scale `s`, offset `tx`, `ty`), cut
   * to the canvas. The rects at the scale are worked out once per layout and scale; the offset only
   * moves them, into a pool reused frame to frame, so walking and panning allocate nothing.
   */
  private outdoorRects(l: Layout, s: number, tx: number, ty: number): Rect[] {
    if (this.outdoorView?.l !== l || this.outdoorView.s !== s) {
      const scaled = this.outdoorTiles(l).map((t) => ({ x: Math.round(t.x * TILE * s), y: Math.round(t.y * TILE * s), w: Math.round(t.w * TILE * s), h: Math.round(t.h * TILE * s) }));
      this.outdoorView = { l, s, scaled, pool: scaled.map(() => ({ x: 0, y: 0, w: 0, h: 0 })), rects: [] };
    }
    const v = this.outdoorView;
    const W = this.cv.width;
    const H = this.cv.height;
    v.rects.length = 0;
    for (let i = 0; i < v.scaled.length; i++) {
      const t = v.scaled[i];
      const x0 = Math.max(0, t.x + tx);
      const y0 = Math.max(0, t.y + ty);
      const x1 = Math.min(W, t.x + t.w + tx);
      const y1 = Math.min(H, t.y + t.h + ty);
      if (x1 <= x0 || y1 <= y0) continue;
      const r = v.pool[i];
      r.x = x0;
      r.y = y0;
      r.w = x1 - x0;
      r.h = y1 - y0;
      v.rects.push(r);
    }
    return v.rects;
  }

  private decorKeyNow() {
    return `${decorKey(this.decor)}#${charactersGeneration()}#${portraitsDecoded}`;
  }

  /** A desk's helper spots, given whether its agent is up waving. */
  private helperSpots(r: Resident): HelperSpot[] {
    return r.w.home.pose === "wave" ? HELPER_SPOTS_WAVING : HELPER_SPOTS;
  }

  /** Who of the staff is out helping and where they stand: only beside agents drawn at their desks
   * right now, so nobody vanishes from both places. */
  private placeStaff() {
    const shown = [...this.residents.values()].filter((r) => !r.leaving && !r.w.walking && r.agent.role === "worker" && this.box(r.roomId)?.slots[r.slot]);
    this.atDesk = this.layout?.campus ? staffAtDesks(shown.map((r) => r.agent)) : new Map();
    this.deskStaff = [];
    for (const [id, at] of this.atDesk) {
      const r = shown.find((x) => x.agent.id === at.agentId)!;
      const slot = this.box(r.roomId)!.slots[r.slot];
      const sp = this.helperSpots(r)[at.helper];
      this.deskStaff.push({ id, x: slot.x + sp.dx, y: slot.y + sp.dy });
    }
  }

  /** The staff standing at their spots now: on the campus, and not out helping at a desk. */
  private staffHere() {
    if (!this.layout?.campus) return [];
    return this.staff.filter((st) => !this.atDesk.has(st.id));
  }

  /** Whether the game is showing here: not switched off, and on a campus theme. */
  private playable() {
    return !!this.game && this.game.mode !== "off" && !!this.layout?.campus && isCity(this.theme ?? "");
  }

  private startShow(stop: StopId) {
    this.player.path = [];
    this.player.dir = "down";
    this.pan = { x: 0, y: 0 };
    this.show = { stop, x: this.player.x, y: this.player.y, start: performance.now() };
    this.ev.onPerform(stop);
    this.dirty = true;
  }

  /** Ends the show; one that ran its full time (not cut short by walking off or Esc) earns a heart. */
  private endShow(completed = false) {
    if (!this.show) return;
    this.show = null;
    if (completed) this.emotes.set("you", { emote: "heart", start: performance.now() });
    this.dirty = true;
  }

  /** The player's figure: waving to the audience while on stage, still under Reduce Motion. */
  private playerImage(moving: boolean, now: number | null = null): HTMLCanvasElement {
    if (this.show && !moving) {
      const f = this.player.frames;
      return (this.calm ? f["wave-0"] : f[`wave-${Math.floor(this.player.t * 3) % 2}`]) ?? f["down-0"];
    }
    return this.player.image(moving, now);
  }

  /** A trophy case filled with what you've earned; null (the plain case) when the game is off. */
  private trophyImage(set: "firsts" | "tour"): HTMLCanvasElement | null {
    if (!this.playable()) return null;
    return trophyCaseArt(set, earnedCount(this.game, set === "firsts" ? FIRSTS : TOUR));
  }

  /** A cardboard standee on a little stand: of a person's character as they look now ("you" or
   * "cos"), or of any figure's frame. */
  private standee(g: CanvasRenderingContext2D, x: number, bottom: number, who: "you" | "cos" | HTMLCanvasElement) {
    let img: HTMLCanvasElement | undefined;
    if (typeof who !== "string") img = who;
    else {
      const cos = [...this.residents.values()].find((r) => r.agent.role === "cos");
      img = (who === "you" ? this.player.frames : cos?.w.frames)?.["down-0"];
    }
    if (!img) return;
    // A white card edge round the figure, then the figure, then its stand.
    let edge = STANDEE_EDGES.get(img);
    if (!edge) {
      const c = document.createElement("canvas");
      c.width = img.width + 2;
      c.height = img.height + 2;
      const cg = c.getContext("2d")!;
      for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) cg.drawImage(img, dx, dy);
      cg.globalCompositeOperation = "source-in";
      cg.fillStyle = "#fbf8f4";
      cg.fillRect(0, 0, c.width, c.height);
      edge = c;
      STANDEE_EDGES.set(img, edge);
    }
    const left = Math.round(x - img.width / 2);
    const top = bottom - img.height - 2;
    g.fillStyle = "rgba(40,25,15,0.22)";
    g.fillRect(left + 1, bottom, img.width - 2, 2);
    g.drawImage(edge, left - 1, top - 1);
    g.drawImage(img, left, top);
    g.fillStyle = "#c9a57c";
    g.fillRect(left + 2, bottom - 2, img.width - 4, 3);
    g.fillStyle = "#a88560";
    g.fillRect(left + 2, bottom, img.width - 4, 1);
  }

  /** Lights strung between two lamp-post tops at x0 and x1, sagging in the middle; they twinkle
   * unless motion is reduced. */
  private stringLights(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, now: number) {
    const sag = Math.min(10, (x1 - x0) / 10);
    const at = (t: number) => ({ x: x0 + (x1 - x0) * t, y: y + Math.sin(Math.PI * t) * sag });
    g.fillStyle = "#3a3446";
    for (let t = 0; t <= 1; t += 1 / (x1 - x0)) {
      const p = at(t);
      g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    // Warm white, pink and two of the theme's own colours: no status blue or green up here.
    const colors = ["#fff1b8", "#ffc2de", P.lampShade[1], P.rugs[0]];
    const n = Math.max(2, Math.floor((x1 - x0) / 9));
    for (let k = 1; k < n; k++) {
      const p = at(k / n);
      const dim = !this.calm && Math.floor(now / 500 + k * 1.7) % 5 === 0;
      g.fillStyle = dim ? "#8a8070" : colors[k % colors.length];
      g.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 1, 2, 3);
    }
  }

  /** The lobby's activity wall: a live screen of who's working, who needs you and who's done, with
   * a light for each agent. Its foot is at x, bottom; `w` pixels wide. */
  private activityWall(g: CanvasRenderingContext2D, x: number, bottom: number, w: number, now: number) {
    const h = 42;
    const top = bottom - h;
    const workers = [...this.residents.values()].filter((r) => !r.leaving && r.agent.role === "worker").map((r) => r.agent);
    const kinds = WALL_KINDS;
    // Legs, the bezel, and the dark screen inside it.
    g.fillStyle = "#1c1923";
    g.fillRect(x + 6, bottom - 6, 2, 6);
    g.fillRect(x + w - 8, bottom - 6, 2, 6);
    g.fillStyle = "#c9c5cf";
    g.fillRect(x + 1, top, w - 2, h - 5);
    g.fillStyle = "#15131c";
    g.fillRect(x + 3, top + 2, w - 6, h - 9);
    // LIVE, with a dot that blinks unless motion is reduced.
    const on = this.calm || Math.floor(now / 700) % 2 === 0;
    g.fillStyle = on ? "#ff5a7a" : "#5a2a36";
    g.fillRect(x + 6, top + 5, 3, 3);
    pixelText(g, "LIVE", x + 11, top + 4, "#f4f1f6");
    // The three counts, each beside its colour.
    const col = (w - 12) / 3;
    kinds.forEach((k, i) => {
      // Needs you counts Raggy asking where to route, as the top bar does.
      const n = Math.min(99, workers.filter((a) => k.is(a.state)).length + (i === 1 && this.cosState === "asking" ? 1 : 0));
      const cx = x + 6 + i * col;
      g.fillStyle = k.color;
      g.fillRect(cx, top + 14, 4, 4);
      pixelText(g, String(n), cx + 7, top + 11, "#f4f1f6", 2);
    });
    // A light per agent, in rows along the bottom; those working pulse.
    const per = Math.max(1, Math.floor((w - 12) / 4));
    workers.slice(0, per * 2).forEach((a, i) => {
      const k = kinds.find((kk) => kk.is(a.state));
      const pulse = k === kinds[0] && !this.calm && Math.floor(now / 400 + i) % 3 === 0;
      g.fillStyle = k ? (pulse ? "#d6ecf8" : k.color) : "#4a4656";
      g.fillRect(x + 6 + (i % per) * 4, top + 25 + Math.floor(i / per) * 4, 3, 3);
    });
  }

  /** Zoom in (1), out (−1), or back to the whole map fitted to the window (0). */
  zoomBy(d: number) {
    this.setZoom(d);
  }

  private setZoom(d: number) {
    const was = this.zoom;
    this.zoom = zoomStep(this.zoom, d, this.fitScale());
    this.fitShown = null;
    // Zooming in from the whole map starts where you are.
    if (was < 0 && this.zoom >= 0) this.pan = { x: 0, y: 0 };
    this.plateFit.clear();
    this.dirty = true;
  }

  /** Device pixels per art pixel at the current zoom; fitted, it follows the window and the map. */
  private scale(): number {
    return zoomScale(this.zoom, this.fitShown ?? this.fitScale());
  }

  /** Under 1.25 CSS px per art px, labels go compact and helpers' and staff's tags hide, so they don't
   * crowd each other; from 1.25 up they're full size. */
  private compact(): boolean {
    // Below 1.25 CSS px per art px full-size tags crowd each other (helpers at a desk, lobby signs).
    return this.scale() / this.dpr < 1.25;
  }

  /** The scale that fits the whole map in the window, clear of the top and bottom bars and of any
   * open panel. */
  private fitScale(): number {
    return this.fitView()?.scale ?? ZOOM_LEVELS[0];
  }

  /** The fit and the free rectangle to centre the map in (CSS px, measured from under the top bar). */
  private fitView() {
    const l = this.layout;
    if (!l || !this.cv.width) return null;
    return (this.fitMemo ??= fitView(l.w, l.h, this.cssW, this.cssH - BARS.top - BARS.bottom, this.dpr, this.fitPanels));
  }

  /**
   * The panels over the office (CSS px of the window). Only Fit changes: fitted, the map eases to the
   * new fit (at once under Reduce Motion); zoomed or scrolled away from Fit, nothing moves.
   */
  setPanels(panels: Rect[]) {
    const round = (p: Rect) => ({ x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.w), h: Math.round(p.h) });
    const next = panels.map(round);
    if (JSON.stringify(next) === JSON.stringify(this.panels)) return;
    this.panels = next;
    const gap = 8;
    this.fitPanels = next.map((p) => ({ x: p.x - gap, y: p.y - BARS.top - gap, w: p.w + gap * 2, h: p.h + gap * 2 }));
    this.fitMemo = null;
    if (this.zoom < 0) {
      // Ease from what's on screen now; under Reduce Motion jump straight there. Nothing to ease
      // from before the first frame of this map (at launch the panels report before it's drawn).
      const l = this.layout;
      const d = this.drawn;
      const fresh = !l || !this.cv.width || !d || d.w !== l.w || d.h !== l.h;
      this.fitShown = this.calm || fresh ? null : d.scale;
      if (this.calm || fresh) this.snapCam = true;
      this.plateFit.clear();
      this.dirty = true;
    }
  }

  private resize() {
    this.plateFit.clear();
    this.fitMemo = null;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    // A new screen density (or the first look) shows the whole map again.
    if (dpr !== this.dpr) this.zoom = FIT;
    this.dpr = dpr;
    this.cssW = this.host.clientWidth;
    this.cssH = this.host.clientHeight;
    this.cv.width = Math.round(this.cssW * this.dpr);
    this.cv.height = Math.round(this.cssH * this.dpr);
    this.cv.style.width = `${this.cssW}px`;
    this.cv.style.height = `${this.cssH}px`;
    // Setting the size clears the canvas: paint it again now, before the browser shows a frame,
    // rather than on the next animation frame (a blank frame while resizing, or a blank capture).
    if (this.layout) this.draw(performance.now(), this.player.walking);
    this.dirty = true;
  }

  dispose() {
    if (liveWorld === this) liveWorld = null;
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((d) => d());
    this.cv.remove();
  }

  // ---- data -----------------------------------------------------------------------------

  setData(rooms: Room[], agents: Agent[], cosName: string, selected: string | null, cosState: World["cosState"] = "idle", roomStyles: Record<string, string> = {}) {
    this.cosState = cosState;
    // Each room's campus department; a change refurnishes the rooms, and nothing else moves.
    const depts = deptsFor(rooms.map((r) => r.id), roomStyles);
    const deptKey = [...depts].join("|");
    const refurnish = deptKey !== this.deptKey;
    this.depts = depts;
    this.deptKey = deptKey;
    if (currentTheme() !== this.theme) this.retheme();
    // A new season or event (or the seasonal looks switched): the ground and furniture are dressed
    // again, once. Never per frame: the key only changes with the date or the setting.
    else if ((refurnish || sceneKey() !== this.sceneAt) && this.layout) this.rebuild(this.layout);
    // Sorted by area so people in the same area sit together.
    const workers = agents
      .filter((a) => a.role === "worker" && rooms.some((r) => r.id === a.roomId))
      .sort((a, b) => (a.area ?? "").localeCompare(b.area ?? "") || a.name.localeCompare(b.name));
    const counts = new Map<string, number>();
    for (const a of workers) counts.set(a.roomId, (counts.get(a.roomId) ?? 0) + 1);
    // The IDOLVERSE themes build the campus, with each room in its department's building; Summer
    // keeps the office.
    const layout = this.theme && themeDef(this.theme).campus ? campusLayout(rooms, counts, depts) : layoutOffice(rooms, counts);
    if (layout.key !== this.layout?.key) this.rebuild(layout);

    const used = new Map<string, Set<number>>();
    for (const a of workers) {
      const s = this.slotOf.get(a.id);
      const box = this.box(a.roomId);
      if (s && s.roomId === a.roomId && box && s.slot < box.slots.length) used.set(a.roomId, (used.get(a.roomId) ?? new Set()).add(s.slot));
      else this.slotOf.delete(a.id);
    }
    // Anyone hired to a particular desk sits there; everyone else takes the next free one.
    const byDesk = [...workers].sort((a, b) => (b.desk != null ? 1 : 0) - (a.desk != null ? 1 : 0));
    for (const a of byDesk) {
      if (this.slotOf.has(a.id)) continue;
      // A pending hire turns into a real terminal with the same name: same desk, same body.
      const pending = [...this.residents.values()].find(
        (r) => r.agent.id.startsWith("pending-") && r.agent.name === a.name && r.roomId === a.roomId,
      );
      const taken = used.get(a.roomId) ?? new Set<number>();
      const desks = this.box(a.roomId)?.slots.length ?? 0;
      const wanted = a.desk != null && a.desk < desks && !taken.has(a.desk) ? a.desk : null;
      let slot = pending ? pending.slot : (wanted ?? 0);
      while (!pending && wanted == null && taken.has(slot)) slot++;
      taken.add(slot);
      used.set(a.roomId, taken);
      this.slotOf.set(a.id, { roomId: a.roomId, slot });
      if (pending) {
        // Same object, new key: anything holding a reference (like a walk callback) stays valid.
        this.slotOf.delete(pending.agent.id);
        this.residents.delete(pending.agent.id);
        pending.agent = a;
        pending.leaving = false;
        this.residents.set(a.id, pending);
      }
    }

    const seen = new Set<string>();
    for (const a of workers) {
      seen.add(a.id);
      this.upsert(a, this.slotOf.get(a.id)!.slot);
    }
    const cos = agents.find((a) => a.role === "cos");
    this.cosId = cos?.id ?? null;
    const cosAgent = {
      ...(cos ?? {
        name: cosName,
        roomId: "hq",
        role: "cos",
        managed: true,
        title: "",
        state: "idle",
        brief: null,
        activity: null,
        prompt: null,
        updatedAt: 0,
        unread: false,
        worktree: null,
      }),
      id: "cos",
    } as Agent;
    seen.add("cos");
    this.upsert(cosAgent, 0);
    for (const [id, r] of this.residents) if (!seen.has(id) && !r.leaving) this.leave(r);

    if (lookId("you") !== this.playerLook) {
      this.playerLook = lookId("you");
      this.player.frames = framesFor("you");
    }
    // Frames for helpers and staff who aren't around, or whose look has changed, go.
    const live = new Set<string>(STAFF_IDS.map(staffKeyFor));
    for (const a of workers) (a.helpers ?? []).slice(0, HELPERS_SHOWN).forEach((_, i) => live.add(helperKey(a.name, i)));
    for (const k of helperFrames.keys()) if (!live.has(k)) helperFrames.delete(k);
    for (const st of this.staff) {
      const look = lookId(staffWho(st.id));
      if (look !== st.look) {
        st.look = look;
        st.w.frames = framesFor(staffWho(st.id));
      }
    }
    this.selected = selected && selected === this.cosId ? "cos" : selected;
    // Only real agents react: not the stand-in chief of staff drawn when there isn't one.
    this.react(cos ? [...workers, cosAgent] : workers);
    this.waitingRooms = new Set(workers.filter((a) => a.state === "needs_you" || a.state === "waiting").map((a) => a.roomId));
    this.first = false;
    this.dirty = true;
  }

  /**
   * Emotes for what changed since the last snapshot. The first snapshot (and anyone who just
   * appeared) only records where things stand, so opening the app or a new World sets nobody off;
   * reloading characters or rebuilding the map doesn't touch these maps, so it fires nothing either.
   * The zzz isn't decided here but by the tick's own clock (sleepy()), so a quiet office still gets it.
   */
  private react(agents: Agent[]) {
    const now = performance.now();
    const here = new Set<string>();
    for (const a of agents) {
      here.add(a.id);
      const prev = this.first ? undefined : this.prevState.get(a.id);
      this.prevState.set(a.id, a.state);
      // A resting stretch (D40) starts when they're first seen resting, go idle, or have their done
      // result read (so reading an hour-old result doesn't pop a zzz at once), and ends when they stop
      // resting. Each gets at most one zzz, from sleepy().
      const rest = this.idleSince.get(a.id);
      if (!resting(a)) this.idleSince.delete(a.id);
      else if (!rest || rest.state !== a.state) this.idleSince.set(a.id, { state: a.state, since: now, zzz: false });
      if (prev === undefined) continue;
      const e = emoteFor(prev, a.state, 0);
      if (e && e !== "zzz") this.emotes.set(a.id, { emote: e, start: now });
    }
    for (const id of [...this.prevState.keys()]) if (!here.has(id)) this.prevState.delete(id);
    for (const id of [...this.idleSince.keys()]) if (!here.has(id)) this.idleSince.delete(id);
    for (const id of [...this.emotes.keys()]) if (id !== "you" && !here.has(id)) this.emotes.delete(id);
  }

  /**
   * The time emotes run on. Their start times come from performance.now() (a snapshot has no frame
   * time), and a frame's timestamp is the same timeline but can lag far behind it (headless virtual
   * time; frames paused while the window is hidden), which once kept the zzz check from ever running.
   * The later of the two never runs behind an emote's start.
   */
  private clock(frame: number): number {
    return Math.max(frame, performance.now());
  }

  /** A zzz for each resting stretch that has run long enough, once a stretch, and never over a badge.
   * The rule itself is emoteFor's, asked with the agent's own state; the resting time is scaled so a
   * preview's shorter wait still meets it. */
  private sleepy(now: number) {
    for (const [id, idle] of this.idleSince) {
      if (idle.zzz) continue;
      const r = this.residents.get(id);
      if (!r || r.leaving || this.badgeMark(r.agent)) continue;
      const st = r.agent.state;
      if (emoteFor(st, st, ((now - idle.since) * ZZZ_AFTER_MS) / zzzAfter) !== "zzz") continue;
      idle.zzz = true;
      this.emotes.set(id, { emote: "zzz", start: now });
    }
  }

  /** The badge over an agent's head ("dots", "?", "!", "✓"), or "" for none. */
  private badgeMark(a: Agent): string {
    if (a.role === "cos") return { idle: "", busy: "dots", asking: "?", brief: "!" }[this.cosState];
    if (a.state === "needs_you" || a.state === "waiting") return a.state === "waiting" ? "!" : "?";
    if (a.state === "working") return "dots";
    return a.state === "done" && a.unread ? "✓" : "";
  }

  goTo(agentId: string) {
    const r = this.residents.get(agentId === this.cosId ? "cos" : agentId);
    if (!r) return;
    const s = this.approach(r);
    this.player.path = [];
    this.pan = { x: 0, y: 0 };
    this.player.x = s.x;
    this.player.y = s.y;
    this.player.dir = s.y > r.w.y ? "up" : "down";
    this.dirty = true;
  }

  /** Repaints the floor, the furniture and everyone in it after the theme changes. */
  private retheme() {
    this.theme = currentTheme();
    helperFrames.clear();
    this.player.frames = framesFor("you");
    this.playerLook = lookId("you");
    for (const r of this.residents.values()) {
      r.w.frames = framesFor(r.agent);
      r.look = lookId(r.agent);
    }
    // Rebuilding finds the staff's spots again and dresses them in the new theme.
    if (this.layout) this.rebuild(this.layout);
    this.dirty = true;
  }

  private box(id: string): RoomBox | undefined {
    return this.layout?.rooms.find((r) => r.room.id === id);
  }

  private rebuild(l: Layout) {
    this.layout = l;
    this.fitMemo = null;
    // A theme's dressing keeps every room, desk and door, and changes what stands around them.
    const look = this.theme ? themeDef(this.theme).dress(l, this.depts) : l;
    this.signs = look.signs ?? [];
    this.sceneAt = sceneKey();
    this.floor = floorLayer(look);
    if (furnished !== currentTheme()) {
      DESK = outlined(deskSprite());
      CHAIR = outlined(chairSprite());
      furnished = currentTheme();
    }
    // Walls, solid furniture, desks and chairs: everything you can't walk through.
    const nav = navFor(l, look);
    this.nav = nav;
    const cases = trophyCases(look);
    this.cases = cases.map(caseSpot);
    this.spots = performSpots(l, look, nav);
    this.staff = staffSpots(l, look, nav, this.spots).map((sp) => {
      const w = new Walker(framesFor(staffWho(sp.id)));
      w.x = sp.x;
      w.y = sp.y;
      w.home = { x: sp.x, y: sp.y, dir: "down", pose: "stand" };
      return { id: sp.id, w, look: lookId(staffWho(sp.id)) };
    });
    // A show goes on through a rebuild if its stop is still where you're standing.
    const sh = this.show;
    if (sh && !this.spots.some((sp) => sp.stop === sh.stop && Math.hypot(sp.x - sh.x, sp.y - sh.y) < 0.3)) this.show = null;
    this.look = look;
    this.furnish();
    // Soft light: a pool on the ground at each lamp's foot, and a halo behind each string-light bulb.
    this.lampSpots = look.props
      .filter((p) => p.kind === "lamp-post" || p.kind === "lamp")
      .map((p) => ({ x: (p.x - l.ox) * TILE + 8, y: (p.y + p.h) * TILE - 2 }));
    this.bulbs = [];
    for (const ln of l.lights ?? []) {
      const x0 = (ln.x0 - l.ox) * TILE + 8;
      const x1 = (ln.x1 - l.ox) * TILE + 8;
      const y = (ln.y + 1) * TILE - 41;
      const sag = Math.min(10, (x1 - x0) / 10);
      const n = Math.max(2, Math.floor((x1 - x0) / 9));
      for (let k = 1; k < n; k++) this.bulbs.push({ x: Math.round(x0 + ((x1 - x0) * k) / n), y: Math.round(y + Math.sin((Math.PI * k) / n) * sag) + 2, k });
    }
    this.garland = null;
    const arch = look.props.find((p) => p.kind === "photo-arch");
    const stage = look.props.find((p) => p.kind === "stage");
    if (l.campus && arch && stage) {
      const top = (p: typeof arch) => (p.y + p.h) * TILE - (propSprite(p.kind)?.img.height ?? TILE) + 1;
      const [x0, y0] = [(arch.x + arch.w - l.ox) * TILE - 3, top(arch) + 3];
      const [x1, y1] = [(stage.x - l.ox) * TILE + 3, top(stage) + 3];
      if (x1 - x0 > 24) {
        const sag = Math.min(12, (x1 - x0) / 8);
        const at = (t: number) => ({ x: Math.round(x0 + (x1 - x0) * t), y: Math.round(y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * sag) });
        // Drawn once here into its own canvas, then blitted each frame.
        const star = garlandStar();
        const [hw, hh] = [star.width >> 1, star.height >> 1];
        const left = x0 - hw;
        const top = Math.min(y0, y1) - hh;
        const img = document.createElement("canvas");
        img.width = x1 - x0 + star.width + 1;
        img.height = Math.abs(y1 - y0) + Math.ceil(sag) + star.height + 2;
        const gg = img.getContext("2d")!;
        gg.fillStyle = "#3a3446";
        for (let x = 0; x <= x1 - x0; x++) {
          const p = at(x / (x1 - x0));
          gg.fillRect(p.x - left, p.y - top, 1, 1);
        }
        const n = Math.max(2, Math.round((x1 - x0) / 14));
        for (let k = 1; k < n; k++) {
          const p = at(k / n);
          gg.drawImage(star, p.x - hw - left, p.y - hh + 1 - top);
        }
        this.garland = { img, x: left, y: top };
      }
    }
    for (const r of this.residents.values()) this.settle(r, true);
    if (this.first || !nav.walkable(this.player.x, this.player.y)) {
      this.player.x = l.spawn.x;
      this.player.y = l.spawn.y;
      this.player.dir = "up";
      this.cam = { x: this.player.x, y: this.player.y };
    }
  }

  /**
   * The furniture to draw: the dressed layout's props, with whatever you've put in each decoration
   * spot standing in for its prop (same footprint, so walking is unchanged), and the standees.
   */
  // Decorations only change what's drawn: stops, staff spots, trophy cases and nav must keep using
  // the undecorated layout (the showcase stop is found by its "standee" props).
  private furnish() {
    const l = this.layout;
    const look = this.look;
    this.decorAt = this.decorKeyNow();
    if (!l || !look) return;
    const cases = trophyCases(look);
    // What each value draws as, worked out once here.
    const art = new Map<string, HTMLCanvasElement | "person" | null>();
    const artOf = (s: Shown) => {
      const k = JSON.stringify(s);
      if (!art.has(k)) art.set(k, this.decorArt(s));
      return art.get(k)!;
    };
    const { props, placed } = applyDecor(look.props, (l as Partial<CampusLayout>).decor ?? [], l.campus ? this.decor : null, (s) => artOf(s) !== null);
    this.props = [];
    // A picture standing with its bottom on row `bottom` (a footprint's bottom edge), x in art px.
    const push = (img: HTMLCanvasElement, x: number, bottom: number, trophy: "firsts" | "tour" | null = null) =>
      this.props.push({ y: bottom, img, x, top: bottom * TILE - img.height + 1, trophy });
    for (const p of props) {
      const s = propSprite(p.kind);
      if (!s) continue;
      const k = cases.indexOf(p);
      push(s.img, (p.x - l.ox) * TILE - 1, p.y + p.h, k === 0 ? "firsts" : k === 1 ? "tour" : null);
    }
    const cutouts: Cutout[] = (l.standees ?? []).filter((st) => !placed.some((d) => d.spot.x === st.x && d.spot.y === st.y));
    for (const d of placed) {
      const a = artOf(d.shown);
      if (a === "person" && d.shown.kind === "person") cutouts.push({ x: d.spot.x, y: d.spot.y + d.spot.h - 1, who: d.shown.who });
      else if (a && a !== "person" && d.shown.kind === "standee") cutouts.push({ x: d.spot.x, y: d.spot.y + d.spot.h - 1, img: a });
      else if (a && a !== "person") {
        // Centred on its footprint, standing on its bottom edge.
        const x = Math.round((d.spot.x - l.ox) * TILE + (d.spot.w * TILE - a.width) / 2);
        push(a, x, d.spot.y + d.spot.h);
      }
    }
    this.cutouts = cutouts;
  }

  /** What a decoration draws as: an image, "person" for a live standee of you or the chief of staff,
   * or null when it can't be drawn (an unknown item, a character whose collection isn't here, or a
   * drawn look), which shows the spot's own prop instead. */
  private decorArt(s: Shown): HTMLCanvasElement | "person" | null {
    if (s.kind === "person") return "person";
    if (s.kind === "item") return decorSprite(s.id)?.img ?? null;
    if (s.kind === "prop") return null;
    const c = character(s.char);
    const frame = c ? spriteFrames(c)?.["down-0"] : undefined;
    if (!c || !frame) return null;
    if (s.kind === "standee") return frame;
    if (s.kind === "plush") return plushSprite(frame).img;
    const portrait = this.portrait(c);
    return portrait ? posterSprite(portrait).img : null;
  }

  /** A character's portrait as a canvas, for a poster; null until it's decoded (then the
   * furniture is drawn again). */
  private portrait(c: Character): HTMLCanvasElement | null {
    const gen = charactersGeneration();
    // Collections read again: the old portraits go.
    if (gen !== portraitsGen) {
      PORTRAITS.clear();
      portraitsGen = gen;
    }
    const k = `${gen}:${c.fullId}`;
    const hit = PORTRAITS.get(k);
    if (hit && hit !== "loading" && hit !== "failed") return hit;
    if (hit || typeof Image === "undefined") return null;
    const url = spritePortrait(c);
    if (!url) {
      PORTRAITS.set(k, "failed");
      return null;
    }
    PORTRAITS.set(k, "loading");
    const img = new Image();
    img.onload = () => {
      // Read again meanwhile: this one's out of date.
      if (portraitsGen !== gen) return;
      const [cv, g] = canvas(img.naturalWidth, img.naturalHeight);
      g.drawImage(img, 0, 0);
      PORTRAITS.set(k, cv);
      // Every World's key changes, so any World redraws on its next snapshot; this one now.
      portraitsDecoded++;
      this.furnish();
      this.dirty = true;
    };
    img.onerror = () => {
      if (portraitsGen !== gen) return;
      PORTRAITS.set(k, "failed");
      console.warn(`Couldn't draw ${c.name}'s poster: the portrait didn't decode.`);
    };
    img.src = url;
    return null;
  }

  // ---- residents --------------------------------------------------------------------------

  private homeFor(a: Agent, slot: number): Walker["home"] {
    if (a.role === "cos" && this.layout) return { x: this.layout.cos.x, y: this.layout.cos.y, dir: "down", pose: "stand" };
    const s = this.box(a.roomId)?.slots[slot];
    if (!s) return { x: 0, y: 0, dir: "down", pose: "stand" };
    if (a.state === "needs_you" || a.state === "waiting") return { x: s.x + 2.5, y: s.y + 1.7, dir: "down", pose: "wave" };
    return { x: s.x + 1, y: s.y + 1.75, dir: "up", pose: "sit" };
  }

  private upsert(a: Agent, slot: number) {
    let r = this.residents.get(a.id);
    if (!r) {
      const w = new Walker(framesFor(a));
      w.seed = seedOf(a.id);
      r = { agent: a, w, look: lookId(a), roomId: a.roomId, slot, leaving: false };
      this.residents.set(a.id, r);
      // Everyone simply appears at their desk: new hires included, no walking in.
      w.home = this.homeFor(a, slot);
      this.settle(r, true);
    }
    r.agent = a;
    r.slot = slot;
    r.roomId = a.roomId;
    // Dressed as someone new: same person, same place, new look.
    const look = lookId(a);
    if (look !== r.look) {
      r.look = look;
      r.w.frames = framesFor(a);
    }
    const home = this.homeFor(a, slot);
    const moved = Math.hypot(home.x - r.w.home.x, home.y - r.w.home.y) > 0.05;
    r.w.home = home;
    if (moved) this.settle(r, true);
  }

  private settle(r: Resident, snap: boolean) {
    if (r.leaving) return;
    if (snap) {
      r.w.path = [];
      r.w.x = r.w.home.x;
      r.w.y = r.w.home.y;
    }
    r.w.dir = r.w.home.dir;
  }

  private leave(r: Resident) {
    r.leaving = true;
    // Only remove this exact resident; its key may have been taken over meanwhile.
    if (this.residents.get(r.agent.id) === r) this.residents.delete(r.agent.id);
    this.slotOf.delete(r.agent.id);
    this.dirty = true;
  }

  // ---- interaction ------------------------------------------------------------------------

  /** Where to stand to talk to someone: beside a seated agent, in front of anyone else. */
  private approach(r: Resident) {
    const { x, y } = r.w;
    const seated = r.w.home.pose === "sit" && !r.w.walking;
    // From behind a seated agent's chair, so the spots beside the desk stay free for their helpers.
    const cand = seated
      ? [
          { x, y: y + 0.9 },
          { x: x + 1.4, y },
          { x: x - 1.4, y },
        ]
      : [
          { x, y: y + 1.2 },
          { x: x + 0.9, y: y + 0.5 },
          { x: x - 0.9, y: y + 0.5 },
          { x: x + 1, y },
          { x: x - 1, y },
          { x, y: y - 1 },
        ];
    return cand.find((c) => this.nav?.walkable(c.x, c.y)) ?? { x, y: y + 1.2 };
  }

  private interact() {
    const f = this.focus;
    if (!f) return;
    if (f.kind === "agent") this.ev.onOpen(f.id);
    else if (f.kind === "cos") this.ev.onCos();
    else if (f.kind === "hire") this.ev.onHire(f.roomId, f.roomName, f.slot);
    // The game's and the staff's E only work in the open world, not under a card.
    else if ((f.kind === "perform" || f.kind === "book" || f.kind === "staff" || f.kind === "decor") && this.dialogOpen) return;
    else if (f.kind === "perform") this.startShow(f.stop);
    else if (f.kind === "book") this.ev.onBook();
    else if (f.kind === "staff") this.ev.onStaff(f.id);
    else if (f.kind === "addroom") this.ev.onAddRoom(f.dept);
    else if (f.kind === "decor") this.ev.onDecor?.(f.spot);
  }

  private toWorld(cx: number, cy: number) {
    const s = (this.scale() / this.dpr) * TILE;
    return { x: (cx - this.cssW / 2) / s + this.cam.x, y: (cy - this.cssH / 2) / s + this.cam.y };
  }

  private click(e: MouseEvent) {
    if (!this.nav) return;
    const rect = this.cv.getBoundingClientRect();
    const p = this.toWorld(e.clientX - rect.left, e.clientY - rect.top);
    // A specialist helping at a desk: their card.
    const helping = this.deskStaff.find((x) => Math.abs(p.x - x.x) < 0.6 && p.y > x.y - 1.7 && p.y < x.y + 0.2);
    if (helping) {
      this.ev.onStaff(helping.id);
      return;
    }
    const hit = [...this.residents.values()]
      .filter((r) => !r.leaving && Math.abs(p.x - r.w.x) < 0.6 && p.y > r.w.y - 1.7 && p.y < r.w.y + 0.2)
      .sort((a, b) => b.w.y - a.w.y)[0];
    if (hit) {
      if (hit.agent.role === "cos") this.ev.onCos();
      else this.ev.onOpen(hit.agent.id);
      const s = this.approach(hit);
      const path = this.nav.path(this.player.x, this.player.y, s.x, s.y);
      if (path) {
        this.player.walkTo(path, () => {
          this.player.dir = hit.w.y < this.player.y ? "up" : "down";
        });
        this.pan = { x: 0, y: 0 };
        this.dirty = true;
      }
      return;
    }
    // One of the agency staff at their spot: their card, and walk over.
    const st = this.staffHere().find((x) => Math.abs(p.x - x.w.x) < 0.6 && p.y > x.w.y - 1.7 && p.y < x.w.y + 0.2);
    if (st) {
      this.ev.onStaff(st.id);
      const path = this.nav.path(this.player.x, this.player.y, st.w.x, st.w.y + 1);
      if (path) {
        this.player.walkTo(path, () => (this.player.dir = "up"));
        this.pan = { x: 0, y: 0 };
      }
      this.dirty = true;
      return;
    }
    // A free desk: hire someone to sit at exactly this one.
    const desk = this.freeDeskAt(p.x, p.y);
    if (desk) {
      this.ev.onHire(desk.roomId, desk.roomName, desk.slot);
      const path = this.nav.path(this.player.x, this.player.y, desk.x + 1, desk.y + 2.2);
      if (path) {
        this.player.walkTo(path);
        this.pan = { x: 0, y: 0 };
      }
      this.dirty = true;
      return;
    }
    if (this.nav.walkable(p.x, p.y)) {
      const path = this.nav.path(this.player.x, this.player.y, p.x, p.y);
      if (path) {
        this.player.walkTo(path);
        this.pan = { x: 0, y: 0 };
      }
      this.dirty = true;
    }
  }

  /** The free desk (desk, chair or the floor just behind it) at a point, if there is one. */
  private freeDeskAt(x: number, y: number) {
    if (!this.layout) return null;
    for (const rb of this.layout.rooms) {
      const taken = new Set([...this.residents.values()].filter((r) => r.roomId === rb.room.id && !r.leaving).map((r) => r.slot));
      for (let i = 0; i < rb.slots.length; i++) {
        const s = rb.slots[i];
        if (!taken.has(i) && x >= s.x - 0.2 && x <= s.x + 2.2 && y >= s.y - 0.9 && y <= s.y + 2) {
          return { roomId: rb.room.id, roomName: rb.room.name, slot: i, x: s.x, y: s.y };
        }
      }
    }
    return null;
  }

  private updateFocus() {
    let best: Focus = null;
    let bestD = 1.6;
    for (const r of this.residents.values()) {
      if (r.leaving) continue;
      const d = Math.hypot(r.w.x - this.player.x, r.w.y - this.player.y) - (r.agent.role === "cos" ? 0.5 : 0);
      if (d < bestD) {
        bestD = d;
        best = r.agent.role === "cos" ? { kind: "cos", name: r.agent.name } : { kind: "agent", id: r.agent.id, name: r.agent.name };
      }
    }
    // A specialist helping at a desk, when you're nearer them than the agent they're helping.
    for (const ds of this.deskStaff) {
      const d = Math.hypot(ds.x - this.player.x, ds.y - this.player.y);
      if (d < Math.min(bestD, 1.1)) {
        bestD = d;
        best = { kind: "staff", id: ds.id, name: staffDef(ds.id)!.role };
      }
    }
    for (const st of this.staffHere()) {
      const d = Math.hypot(st.w.x - this.player.x, st.w.y - this.player.y);
      if (!best && d < Math.min(bestD, 1.3)) {
        bestD = d;
        best = { kind: "staff", id: st.id, name: staffDef(st.id)!.role };
      }
    }
    if (!best && this.layout) {
      for (const rb of this.layout.rooms) {
        const taken = new Set([...this.residents.values()].filter((r) => r.roomId === rb.room.id && !r.leaving).map((r) => r.slot));
        rb.slots.forEach((s, i) => {
          if (taken.has(i)) return;
          const d = Math.hypot(s.x + 1 - this.player.x, s.y + 2.2 - this.player.y);
          if (d < Math.min(bestD, 1.1)) {
            bestD = d;
            best = { kind: "hire", roomId: rb.room.id, roomName: rb.room.name, slot: i };
          }
        });
      }
    }
    for (const vacant of this.layout?.rooms.filter((rb) => rb.vacant) ?? []) {
      if (best) break;
      const { x0, x1, y0, y1 } = vacant;
      const p = this.player;
      if (p.x > x0 - 0.6 && p.x < x1 + 0.6 && p.y > y0 - 0.6 && p.y < y1 + 0.6) {
        const dept = vacant.room.id.startsWith("vacant:") ? (vacant.room.id.slice(7) as Dept) : undefined;
        best = dept ? { kind: "addroom", dept, deptName: deptDef(dept).name } : { kind: "addroom" };
      }
    }
    // On a campus with the game on: the tour stops and the trophy cases.
    if (this.playable()) {
      if (this.show) best = { kind: "performing", name: STOP_INFO[this.show.stop].name };
      else if (!best) {
        let near = 1.1;
        for (const sp of this.spots) {
          const d = Math.hypot(sp.x - this.player.x, sp.y - this.player.y);
          if (d < near) {
            near = d;
            best = { kind: "perform", stop: sp.stop, name: STOP_INFO[sp.stop].name };
          }
        }
        if (!best && this.cases.some((c) => Math.hypot(c.x - this.player.x, c.y - this.player.y) < 1.4)) best = { kind: "book" };
      }
    }
    // Decoration spots come last: people and everything else win (D42). A tour stop or a trophy
    // case gives way only when you're right up against a decoration (decorNear).
    const spots = (this.layout as Partial<CampusLayout> | null)?.decor;
    const b = best as Focus;
    if ((!b || b.kind === "perform" || b.kind === "book") && !this.show && this.layout?.campus && spots) {
      const d = decorNear(spots, this.player.x, this.player.y, !!b);
      if (d) best = { kind: "decor", spot: d.id, name: d.name };
    }
    const key = best ? JSON.stringify(best) : "";
    if (key !== this.focusKey) {
      this.focusKey = key;
      this.focus = best;
      this.ev.onFocus(best);
      this.dirty = true;
    }
  }

  private movePlayer(dt: number): boolean {
    if (this.player.step(dt)) return true;
    const k = this.keys;
    let dx = 0;
    let dy = 0;
    if (k.has("w") || k.has("arrowup")) dy -= 1;
    if (k.has("s") || k.has("arrowdown")) dy += 1;
    if (k.has("a") || k.has("arrowleft")) dx -= 1;
    if (k.has("d") || k.has("arrowright")) dx += 1;
    if (!dx && !dy) return false;
    this.pan = { x: 0, y: 0 };
    const len = Math.hypot(dx, dy);
    const v = (k.has("shift") ? 10 : 7) * dt;
    const nx = this.player.x + (dx / len) * v;
    const ny = this.player.y + (dy / len) * v;
    const nav = this.nav;
    if (!nav || nav.walkable(nx, ny)) {
      this.player.x = nx;
      this.player.y = ny;
    } else if (nav.walkable(nx, this.player.y)) this.player.x = nx;
    else if (nav.walkable(this.player.x, ny)) this.player.y = ny;
    this.player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    return true;
  }

  // ---- loop -------------------------------------------------------------------------------

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    // `last` starts as performance.now(), which a frame's time can trail: never a step backwards.
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    // Shows and emotes are timed from performance.now(): measure them on the same clock.
    const clock = this.clock(now);
    const moving = this.movePlayer(dt);
    // Walking away (or being sent somewhere) ends a show, as does its time running out.
    const sh = this.show;
    // Only a show that runs its full time counts as finished (and earns a heart).
    if (sh && (moving || this.player.walking || Math.hypot(this.player.x - sh.x, this.player.y - sh.y) > 0.05)) this.endShow();
    else if (sh && clock - sh.start > SHOW_MS) this.endShow(true);
    else if (sh && !this.calm) this.dirty = true;
    // Stepping into a campus area, for Open house.
    const area = this.layout ? areaAt(this.layout, this.player.x, this.player.y) : null;
    if (area !== this.area) {
      this.area = area;
      this.ev.onArea(area);
    }
    let walkers = false;
    let animated = false;
    for (const r of this.residents.values()) {
      if (r.w.step(dt)) walkers = true;
      if (r.w.home.pose !== "stand" || r.agent.helpers?.length) animated = true;
      r.w.t += dt;
    }
    this.player.t += dt;
    // About once a second, any idle stretch now due its zzz gets it. Nothing redraws unless one pops.
    if (clock - this.zzzChecked >= 1000) {
      this.zzzChecked = clock;
      this.sleepy(clock);
    }
    // An emote showing redraws at the animated rate for its two seconds, then the quiet tick resumes.
    for (const [id, e] of this.emotes) if (clock - e.start >= EMOTE_MS) this.emotes.delete(id);
    if (this.emotes.size) animated = true;
    // A refit after a panel opened or closed: the scale steps a quarter at a time toward the fit.
    if (this.fitShown !== null) {
      const want = this.fitScale();
      const d = want - this.fitShown;
      this.fitShown = Math.abs(d) <= 0.25 ? null : this.fitShown + Math.sign(d) * 0.25;
      this.plateFit.clear();
      this.dirty = true;
    }
    const target = this.camTarget();
    if (this.snapCam) {
      this.snapCam = false;
      this.cam = { ...target };
    }
    const settling = Math.hypot(this.cam.x - target.x, this.cam.y - target.y) > 0.01;
    const active = moving || walkers || settling || this.dirty;
    const interval = active ? 0 : animated ? 1000 / 12 : 1000 / 4;
    if (now - this.lastDraw < interval) return;
    const step = Math.min(0.1, (now - this.lastDraw) / 1000);
    this.lastDraw = now;
    this.dirty = false;
    const k = 1 - Math.exp(-step * 7);
    this.cam.x += (target.x - this.cam.x) * k;
    this.cam.y += (target.y - this.cam.y) * k;
    this.placeStaff();
    this.updateFocus();
    this.draw(now, moving || this.player.walking);
    if (this.layout) {
      const d = (this.drawn ??= { w: 0, h: 0, scale: 0 });
      d.w = this.layout.w;
      d.h = this.layout.h;
      d.scale = this.scale();
    }
  };

  /** Follow the player, but keep the office filling the view instead of showing empty space. */
  private camTarget() {
    const l = this.layout;
    if (!l) return { x: this.player.x, y: this.player.y };
    const per = (this.scale() / this.dpr) * TILE;
    const hw = this.cssW / 2 / per;
    const hh = this.cssH / 2 / per;
    // Fitted, the whole map sits still in the middle of the space between the bars, if it fits
    // there (a very big map can't, even at the smallest fit: then it follows you like any zoom).
    // Fitted, the map is centred in the free space beside or below any open panel.
    const free = this.fitView()?.rect ?? { x: 0, y: 0, w: this.cssW, h: this.cssH - BARS.top - BARS.bottom };
    // (Judged at the fit itself, so easing between two fits doesn't drop out of it for a frame.)
    const fitPer = (this.fitScale() / this.dpr) * TILE;
    // Whether it fits the window between the bars: at the smallest scale it may overlap a panel a
    // little when the free space is narrow, and it still sits centred in the largest free space.
    const fits = l.w * fitPer <= this.cssW + 0.5 && l.h * fitPer <= this.cssH - BARS.top - BARS.bottom + 0.5;
    if (this.zoom < 0 && fits) {
      // Centred in the free space, but kept inside the window when the map is wider than that space.
      const [mw, mh, areaH] = [l.w * per, l.h * per, this.cssH - BARS.top - BARS.bottom];
      const clamp = (v: number, half: number, max: number) => (half * 2 >= max ? max / 2 : Math.min(max - half, Math.max(half, v)));
      const [cx, cy] = [clamp(free.x + free.w / 2, mw / 2, this.cssW), BARS.top + clamp(free.y + free.h / 2, mh / 2, areaH)];
      const mid = { x: l.ox + l.w / 2 + (this.cssW / 2 - cx) / per, y: l.h / 2 + (this.cssH / 2 - cy) / per };
      if (this.hold) Object.assign(this.hold, mid);
      this.pan = { x: mid.x - this.player.x, y: mid.y - this.player.y };
      return mid;
    }
    // A little margin around the building, plus room for the top and bottom bars.
    const pad = 1.5;
    const top = BARS.top / per;
    const bottom = BARS.bottom / per;
    const fit = (v: number, min: number, max: number, half: number) =>
      max - min <= half * 2 ? (min + max) / 2 : Math.min(max - half, Math.max(min + half, v));
    // With a card open the office holds still under it instead of following you.
    if (this.hold) {
      this.hold.x = fit(this.hold.x, l.ox - pad, l.ox + l.w + pad, hw);
      this.hold.y = fit(this.hold.y, -pad - top, l.h + pad + bottom, hh);
      return { ...this.hold };
    }
    const x = fit(this.player.x + this.pan.x, l.ox - pad, l.ox + l.w + pad, hw);
    const y = fit(this.player.y + this.pan.y, -pad - top, l.h + pad + bottom, hh);
    // Keep the pan inside what the camera can actually show, so scrolling back responds at once.
    this.pan.x = x - this.player.x;
    this.pan.y = y - this.player.y;
    return { x, y };
  }

  private draw(now: number, playerMoving: boolean) {
    const l = this.layout;
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!l || !this.floor) {
      g.fillStyle = scene().void;
      g.fillRect(0, 0, this.cv.width, this.cv.height);
      return;
    }

    const s = this.scale();
    // Breathing and blinking: the time to pick idle frames at, or null to hold still (Reduce Motion).
    const life = this.calm ? null : now;
    // The sky behind the map, in screen space: at least one device pixel per sky pixel (so a small
    // fit scale doesn't build a huge canvas), whole sky pixels otherwise. Cached per theme, size and
    // twinkle frame, which steps about once a second on the idle tick (still when calm). The moon
    // sits a fifth of the way across, just under the top bar.
    const k = Math.max(1, s);
    const skyW = Math.ceil(this.cv.width / k);
    const skyH = Math.ceil(this.cv.height / k);
    g.imageSmoothingEnabled = false;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.drawImage(skyArt(skyW, skyH, this.calm ? 0 : Math.floor(now / 1000) % 4, Math.round(0.22 * skyW), Math.round((54 * this.dpr) / k)), 0, 0);
    const z = s / this.dpr;
    // Snap the camera to whole art pixels so nothing shimmers.
    const camX = Math.round((this.cam.x - l.ox) * TILE * s) / s;
    const camY = Math.round(this.cam.y * TILE * s) / s;
    const tx = Math.round(this.cv.width / 2 - camX * s);
    const ty = Math.round(this.cv.height / 2 - camY * s);
    g.setTransform(s, 0, 0, s, tx, ty);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.floor, 0, 0);
    // Lamp and bulb glows on the ground, under the props, people, tags and the activity wall.
    if (this.lampSpots.length) {
      const lg = lampGlow();
      const hw = lg.width >> 1;
      const hh = lg.height >> 1;
      for (const p of this.lampSpots) g.drawImage(lg, p.x - hw, p.y - hh);
    }
    if (this.bulbs.length) {
      const bg = bulbGlow();
      const hw = bg.width >> 1;
      const hh = bg.height >> 1;
      for (const b of this.bulbs) if (this.calm || Math.floor(now / 500 + b.k * 1.7) % 5 !== 0) g.drawImage(bg, b.x - hw, b.y - hh);
    }

    const wx = (x: number) => (x - l.ox) * TILE;
    // Screen space (CSS px) for labels.
    const sx = (x: number) => (wx(x) * s + tx) / this.dpr;
    const sy = (y: number) => (y * TILE * s + ty) / this.dpr;
    type D = { y: number; f: () => void };
    const list: D[] = [];
    // Tour marks on the floor in front of the stops not yet played in this city.
    if (this.playable() && this.game?.mode === "on") {
      const done = stopsDone(this.game, this.theme ?? "");
      const mark = tourMark();
      for (const sp of this.spots)
        if (!done.includes(sp.stop) && !(this.show && this.show.stop === sp.stop)) g.drawImage(mark, Math.round(wx(sp.x) - mark.width / 2), Math.round(sp.y * TILE - mark.height / 2));
    }
    for (const p of this.props) {
      const img = (p.trophy && this.trophyImage(p.trophy)) || p.img;
      list.push({ y: p.y, f: () => g.drawImage(img, p.x, p.y * TILE - img.height + 1) });
    }
    for (const st of this.cutouts) list.push({ y: st.y + 1, f: () => this.standee(g, wx(st.x) + 8, (st.y + 1) * TILE - 2, "img" in st ? st.img : st.who) });
    const wall = l.display;
    if (wall) list.push({ y: wall.y + 1, f: () => this.activityWall(g, wx(wall.x), (wall.y + 1) * TILE, wall.w * TILE, now) });

    const occupant = new Map<string, Resident>();
    for (const r of this.residents.values()) if (!r.leaving && r.agent.role === "worker") occupant.set(`${r.roomId}:${r.slot}`, r);
    for (const rb of l.rooms)
      rb.slots.forEach((sl, i) => {
        const r = occupant.get(`${rb.room.id}:${i}`);
        const dx = wx(sl.x) - 1;
        const dy = (sl.y + 1) * TILE - DESK.img.height + 1;
        list.push({
          y: sl.y + 1,
          f: () => {
            g.drawImage(DESK.img, dx, dy);
            this.screen(g, dx + 1 + SCREEN.x, dy + 1 + SCREEN.y, r?.agent, now);
            if (r?.agent.work) this.papers(g, dx + 1, dy + 1, r.agent.work);
            if (r?.agent.state === "done") {
              g.fillStyle = "#f4f1ea";
              g.fillRect(dx + 27, dy + 14, 3, 3);
              g.fillRect(dx + 30, dy + 15, 1, 1);
            }
          },
        });
        const cx = wx(sl.x) + 8 - 1;
        const cy = (sl.y + 2) * TILE - CHAIR.img.height + 1;
        // Seated people are drawn over their chair so you can see who's at the desk.
        list.push({ y: r && !r.w.walking && r.w.home.pose === "sit" ? sl.y + 1.5 : sl.y + 2.01, f: () => g.drawImage(CHAIR.img, cx, cy) });
      });

    const people: { r: Resident | null; w: Walker }[] = [{ r: null, w: this.player }];
    const helperTags: { x: number; y: number; text: string; sprite: boolean; above: number }[] = [];
    // The agency staff at their spots, standing.
    const staffHere = this.staffHere();
    for (const st of staffHere)
      list.push({
        y: st.w.y,
        f: () => {
          const px = Math.round(wx(st.w.x));
          const py = Math.round(st.w.y * TILE);
          g.fillStyle = "rgba(40,25,15,0.25)";
          g.fillRect(px - 4, py - 1, 8, 2);
          g.fillRect(px - 3, py + 1, 6, 1);
          const img = st.w.image(false, life);
          g.drawImage(img, px - Math.floor(img.width / 2), py - img.height + 2);
        },
      });
    for (const r of this.residents.values()) people.push({ r, w: r.w });
    for (const r of this.residents.values()) {
      const helpers = r.agent.helpers ?? [];
      const slot = this.box(r.roomId)?.slots[r.slot];
      if (!helpers.length || !slot || r.w.walking || r.leaving) continue;
      const spots = this.helperSpots(r);
      helpers.slice(0, HELPERS_SHOWN).forEach((h, i) => {
        const spot = spots[i];
        const hx = slot.x + spot.dx;
        const hy = slot.y + spot.dy;
        // A specialist always wears their staff character; where they stand is placeStaff's business.
        const { frames, sprite } = isStaff(h.kind) ? staffLook(h.kind) : helperLook(r.agent.name, i);
        const face = hx > r.w.x ? "left" : "right";
        const above = spot.tagAbove ? (sprite ? frames["down-0"].height - 2 : 21) : 0;
        helperTags.push({ x: hx, y: hy, text: kindLabel(h.kind), sprite, above });
        list.push({
          y: hy,
          f: () => {
            const px = Math.round(wx(hx));
            const py = Math.round(hy * TILE);
            const bob = this.calm ? 0 : Math.round(Math.sin(now / 160 + i * 2) * 0.6);
            g.fillStyle = "rgba(40,25,15,0.22)";
            g.fillRect(px - 3, py - 1, 6, 2);
            const img = frames[`${face}-0`];
            // Pack characters at their own size, like everyone else; drawn figures small, as helpers.
            if (sprite) g.drawImage(img, px - Math.floor(img.width / 2), py - img.height + 2 + bob);
            else g.drawImage(img, px - 7.5, py - 19.5 + bob, 15, 21);
          },
        });
      });
    }
    for (const p of people) {
      const moving = p.r ? p.w.walking : playerMoving;
      list.push({
        y: p.w.y,
        f: () => {
          const px = Math.round(wx(p.w.x));
          const py = Math.round(p.w.y * TILE);
          g.fillStyle = "rgba(40,25,15,0.25)";
          g.fillRect(px - 4, py - 1, 8, 2);
          g.fillRect(px - 3, py + 1, 6, 1);
          if (!p.r || (this.selected && p.r.agent.id === this.selected)) {
            g.fillStyle = p.r ? "rgba(43,109,147,0.55)" : "rgba(255,255,255,0.55)";
            g.fillRect(px - 6, py, 12, 1);
          }
          // Feet on the spot, whatever size the figure is.
          if (!p.r && this.show) this.stageGlow(g, px, py, now);
          const img = p.r ? p.w.image(moving, life) : this.playerImage(moving, life);
          g.drawImage(img, px - Math.floor(img.width / 2), py - img.height + 2);
        },
      });
    }
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.f();
    // String lights overhead, over everyone.
    for (const ln of l.lights ?? []) this.stringLights(g, wx(ln.x0) + 8, wx(ln.x1) + 8, (ln.y + 1) * TILE - 41, now);
    // The star garland: still, whatever the motion setting.
    if (this.garland) g.drawImage(this.garland.img, this.garland.x, this.garland.y);
    if (this.show) this.showLights(g, Math.round(wx(this.player.x)), Math.round(this.player.y * TILE), now);
    // Weather (D42): over the open air only, over the props and people and under every plate, tag,
    // badge, bubble and emote below. It steps four times a second on whatever frames are drawn
    // anyway and never asks for more; a still frame at half density under Reduce Motion.
    if (this.weather && l.campus) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      // The same setting at every zoom (D45: no thinning at the fit): the art spreads particles by
      // outdoor area under a hard cap (60 Gentle, 150 Full).
      this.weatherDrawn = drawWeather(g, this.weather.kind, this.outdoorRects(l, s, tx, ty), s, Math.floor(this.clock(now) / 250), this.weather.density, this.calm);
    }

    // Screen-space labels on top, at full resolution.
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // On the campus, names hang over doorways. A studio's name is on a plate unless it needs you:
    // then it keeps its red tag (plates never carry status). Someone standing in a doorway stays in
    // view: the label lifts onto the wall above their head. Compact, the buildings' own rooms drop
    // their plates, studio plates shorten, and a plate that would touch a name tag gives way to it.
    if (l.campus) {
      const compact = this.compact();
      const tags = compact ? this.tagBoxes(people, sx, sy) : [];
      const bodies = people.map((p) => {
        const img = p.r ? p.w.image(p.w.walking) : this.playerImage(playerMoving);
        const x = sx(p.w.x);
        const feet = sy(p.w.y);
        const hw = (img.width * z) / 3;
        return { x0: x - hw, y0: feet - (img.height - 2 - frameTop(img)) * z, x1: x + hw, y1: feet };
      });
      for (const rb of l.rooms) {
        if (rb.vacant) continue;
        if (!this.waitingRooms.has(rb.room.id)) this.plate(g, sx(rb.sign.x), sy(rb.sign.y), rb.room.name, tags, bodies);
        else {
          const [x, y] = [sx(rb.sign.x), sy(rb.sign.y)];
          const size = Math.round(Math.min(19, Math.max(compact ? 9 : 13, 6.5 * z)));
          g.font = `700 ${size}px ${FONT}`;
          const w = g.measureText(rb.room.name).width + size * 1.3;
          this.plaque(g, x, liftOver(x - w / 2, y, w, size + 11, bodies, y, TILE * z), rb.room.name, true, false, rb.sign.align);
        }
      }
      if (!compact) for (const sg of this.signs) if (AMENITY_NAMES.has(sg.text)) this.plate(g, sx(sg.x), sy(sg.y), sg.text, tags, bodies);
    }
    // Each room's name hangs on the wall beside its door, where you walk past it.
    for (const rb of l.rooms)
      if (!l.campus || rb.vacant)
        this.plaque(g, sx(rb.sign.x), sy(rb.sign.y), rb.vacant ? (l.campus ? rb.room.name : "+ Add a room") : rb.room.name, this.waitingRooms.has(rb.room.id), rb.vacant, rb.sign.align);
    // Buildings and the open spaces wear their names on pills in the theme's colour.
    for (const sg of this.signs)
      if (!(l.campus && AMENITY_NAMES.has(sg.text))) this.plaque(g, sx(sg.x), sy(sg.y), sg.text, false, false, sg.align ?? "center", scene().cosTag);
    // Helpers' and staff's tags first, so an agent's own tag is drawn over a neighbour's.
    // (Not in Summer's dream house, whose helpers stay the untagged dogs they always were.)
    if (!this.compact() && l.campus) for (const t of helperTags) this.nameTag(g, sx(t.x), t.above ? sy(t.y) - t.above * z - 15 : sy(t.y) + 3, t.text, "rgba(28,26,36,0.55)", null, true);
    // At the whole-campus zoom staff tags crowd each other (two stand close in the lounge): hidden, like helpers'.
    if (!this.compact()) for (const st of staffHere) this.nameTag(g, sx(st.w.x), sy(st.w.y) + 3, staffDef(st.id)!.role, scene().cosTag);
    // Emotes go on top of every tag, badge and bubble, in a pass of their own after this loop.
    const emoting: { id: string; x: number; head: number }[] = [];
    for (const p of people) {
      const x = sx(p.w.x);
      const feet = sy(p.w.y);
      // The top of their head, however tall they are and whether they're sitting (measured on the
      // still frame, so badges, bubbles and emotes don't rise and fall with each breath).
      const img = p.r ? p.w.image(p.w.walking) : this.playerImage(playerMoving);
      const head = feet - (img.height - 2 - frameTop(img)) * z;
      const id = p.r ? p.r.agent.id : "you";
      if (this.emotes.has(id)) emoting.push({ id, x, head });
      if (!p.r) {
        this.nameTag(g, x, feet + 3, "You", "rgba(28,26,36,0.72)");
        continue;
      }
      const a = p.r.agent;
      const needs = a.state === "needs_you" || a.state === "waiting";
      const isFocus = this.focus && ((this.focus.kind === "agent" && this.focus.id === a.id) || (this.focus.kind === "cos" && a.role === "cos"));
      const cos = a.role === "cos";
      const flag = needs || (cos && this.cosState === "asking");
      this.nameTag(g, x, feet + 3, a.name, flag ? STATUS.needsTag : cos ? scene().cosTag : "rgba(28,26,36,0.72)", a.area);
      // What they're on, so you can tell your agents apart at a glance.
      const helping = a.helpers?.length ?? 0;
      const caption = cos
        ? "Chief of staff"
        : a.state === "working" && helping
          ? `Running ${helping} ${helping === 1 ? "helper" : "helpers"}`
          : a.state === "working" && a.activity
            ? a.activity
            : a.task;
      // Keep each caption inside its own desk's width.
      if (caption && z >= 1.5) this.caption(g, x, feet + 21, caption, Math.min(170, PITCH * TILE * z - 30));
      const talking = this.dialogOpen && this.selected === a.id;
      if (isFocus && !talking && a.brief?.headline && !cos) this.speech(g, x, head - 4, a.brief.headline, needs);
      else {
        const mark = this.badgeMark(a);
        if (mark) this.badge(g, x, head - 4, mark, now);
      }
    }
    const clock = this.clock(now);
    for (const e of emoting) this.emote(g, e.id, e.x, e.head, clock);
  }

  /** A soft pool of light at your feet while you perform. */
  private stageGlow(g: CanvasRenderingContext2D, x: number, y: number, now: number) {
    const a = this.calm ? 0.4 : 0.32 + 0.1 * Math.sin(now / 260);
    g.fillStyle = `rgba(255,246,214,${a.toFixed(2)})`;
    g.fillRect(x - 9, y - 2, 18, 4);
    g.fillRect(x - 6, y - 3, 12, 6);
  }

  /** The show: a spotlight from above and music notes rising round you; held still under Reduce Motion. */
  private showLights(g: CanvasRenderingContext2D, x: number, feet: number, now: number) {
    const beam = spotlightBeam();
    const t = this.show ? Math.max(0, this.clock(now) - this.show.start) : 0;
    g.save();
    g.globalAlpha = this.calm ? 1 : 0.85 + 0.15 * Math.sin(t / 300);
    g.drawImage(beam, x - Math.floor(beam.width / 2), feet + 3 - beam.height);
    g.restore();
    const head = feet - 30;
    for (let i = 0; i < 3; i++) {
      const note = musicNote(i as 0 | 1 | 2);
      // Each note rises and drifts, a third of a beat after the last; still, spread round you, when calm.
      const phase = this.calm ? 0.35 + i * 0.2 : (t / 1500 + i / 3) % 1;
      const side = i === 1 ? 1 : -1;
      const nx = x + side * (8 + i * 2) + (this.calm ? 0 : Math.round(Math.sin(phase * Math.PI * 2 + i) * 2));
      const ny = head - Math.round(phase * 16);
      g.save();
      g.globalAlpha = this.calm ? 1 : Math.min(1, (1 - phase) * 2.2);
      g.drawImage(note, Math.round(nx - note.width / 2), ny);
      g.restore();
    }
  }

  /** Paper piling up on a desk as its agent works: a sheet every few tool calls, in short stacks
   * either side of the monitor, so a busy desk never grows into the one behind it. */
  private papers(g: CanvasRenderingContext2D, x: number, y: number, work: number) {
    const PER_SHEET = 6;
    const STACK = 6;
    // Back stacks first, so the front ones are drawn over them.
    const spots = [
      { sx: 25, base: 20 },
      { sx: 1, base: 20 },
      { sx: 26, base: 15 },
      { sx: 2, base: 15 },
    ];
    const sheets = Math.min(spots.length * STACK, Math.floor(work / PER_SHEET));
    const stacks = spots.slice(0, Math.ceil(sheets / STACK)).map((spot, i) => ({ ...spot, n: Math.min(STACK, sheets - i * STACK) }));
    for (const { sx, base, n } of [...stacks].reverse()) {
      const left = x + sx;
      const top = y + base - n - 3;
      g.fillStyle = "rgba(42,36,51,0.55)";
      g.fillRect(left - 1, top - 1, 9, n + 5);
      for (let k = 0; k < n; k++) {
        // Edges of the sheets, slightly out of line like a real pile.
        const nudge = k % 3 === 1 ? 1 : 0;
        g.fillStyle = k % 2 ? "#e6e0d4" : "#f3efe6";
        g.fillRect(left + nudge, y + base - k, 7, 1);
      }
      g.fillStyle = "#fbfaf6";
      g.fillRect(left, top, 7, 3);
      g.fillStyle = "#cfc8bb";
      g.fillRect(left + 1, top + 1, 4, 1);
    }
  }

  private screen(g: CanvasRenderingContext2D, x: number, y: number, a: Agent | undefined, now: number) {
    const { w, h } = SCREEN;
    const st = a?.state;
    if (st === "working") {
      g.fillStyle = "#1f3b52";
      g.fillRect(x, y, w, h);
      const off = Math.floor(now / 260);
      for (let row = 0; row < 4; row++) {
        const n = (row + off) * 7919;
        g.fillStyle = row % 2 ? "#58b4e6" : "#a7dcf7";
        g.fillRect(x + 1 + (n % 3), y + 1 + row * 2, 3 + (n % 7), 1);
      }
    } else if (st === "needs_you" || st === "waiting") {
      g.fillStyle = Math.floor(now / 600) % 2 ? "#e2614f" : "#c84a3a";
      g.fillRect(x, y, w, h);
      g.fillStyle = "#fff3ee";
      g.fillRect(x + 5, y + 1, 2, 4);
      g.fillRect(x + 5, y + 6, 2, 1);
    } else if (st === "done" && a?.unread) {
      g.fillStyle = "#2f6b4a";
      g.fillRect(x, y, w, h);
      g.fillStyle = "#a9e3bf";
      g.fillRect(x + 3, y + 4, 1, 1);
      g.fillRect(x + 4, y + 5, 1, 1);
      g.fillRect(x + 5, y + 4, 1, 1);
      g.fillRect(x + 6, y + 3, 1, 1);
      g.fillRect(x + 7, y + 2, 1, 1);
    } else {
      g.fillStyle = a ? "#3b4654" : "#262b34";
      g.fillRect(x, y, w, h);
      g.fillStyle = "rgba(255,255,255,0.08)";
      g.fillRect(x + 1, y + 1, 3, 1);
    }
  }

  /** A name plate mounted over a doorway (C4): pearl or brass by theme, centred on (x, y) at the
   * top of the door row. Compact, it shortens to fit the doorway's bay. */
  private plate(g: CanvasRenderingContext2D, x: number, y: number, text: string, tags: Box[] = [], bodies: Box[] = []) {
    const z = this.scale() / this.dpr;
    const compact = this.compact();
    const size = compact ? 9 : Math.round(Math.min(14, Math.max(11, 5.5 * z)));
    g.font = `650 ${size}px ${FONT}`;
    const max = compact ? Math.round(4.5 * TILE * z) : 0;
    const key = `${size}|${max}|${text}`;
    let fit = this.plateFit.get(key);
    if (!fit) {
      let t = text;
      if (max && g.measureText(t).width > max) {
        while (t.length > 3 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
        t = t.trimEnd() + "…";
      }
      fit = { t, w: Math.round(g.measureText(t).width + size * 1.1) };
      this.plateFit.set(key, fit);
    }
    const { t, w } = fit;
    const h = Math.round(size + (compact ? 5 : 7));
    const left = Math.round(x - w / 2);
    const top = Math.round(liftOver(left, compact ? y : y - h * 0.35, w, h + 1, bodies, y, TILE * z));
    // A name tag wins over a plate.
    if (tags.some((b) => left < b.x1 && b.x0 < left + w && top < b.y1 && b.y0 < top + h + 1)) return;
    const { plate, plateEdge, plateInk } = plateColours();
    g.fillStyle = plateEdge;
    this.round(g, left, top, w, h + 1, 3);
    g.fill();
    g.fillStyle = plate;
    this.round(g, left + 1, top + 1, w - 2, h - 2, 2);
    g.fill();
    g.fillStyle = plateInk;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(t, left + w / 2, top + h / 2 + 0.5);
    g.textAlign = "left";
  }

  /** Where the people's compact name tags will be, in CSS px (as nameTag draws them small), so plates can give way. */
  private tagBoxes(people: { r: Resident | null; w: Walker }[], sx: (x: number) => number, sy: (y: number) => number): Box[] {
    const g = this.g;
    return people.map(({ r, w }) => {
      const name = r ? r.agent.name : "You";
      let tw = this.tagW.get(name);
      if (tw === undefined) {
        g.font = `600 9px ${FONT}`;
        this.tagW.set(name, (tw = g.measureText(name).width + 8));
      }
      const x = sx(w.x);
      const y = sy(w.y) + 3;
      return { x0: x - tw / 2, y0: y, x1: x + tw / 2, y1: y + 12 };
    });
  }

  /** A small sign beside a door. */
  private plaque(g: CanvasRenderingContext2D, x: number, y: number, text: string, flag: boolean, quiet = false, align: "left" | "right" | "center" = "right", color = "#2a2433") {
    // Room names are signage: big enough to read across the office, growing as you zoom in.
    const z = this.scale() / this.dpr;
    // Zoomed out to the whole office, signs shrink with it so they don't crowd each other.
    const size = Math.round(Math.min(19, Math.max(this.compact() ? 9 : 13, 6.5 * z)));
    const h = size + 11;
    g.font = `700 ${size}px ${FONT}`;
    const w = g.measureText(text).width + size * 1.3;
    if (align === "right") x -= w;
    if (align === "center") x -= w / 2;
    g.fillStyle = flag ? STATUS.needsTag : quiet ? "rgba(42,36,51,0.5)" : color;
    this.round(g, x, y, w, h, 6);
    g.fill();
    if (quiet) {
      g.setLineDash([3, 2]);
      g.strokeStyle = "rgba(255,255,255,0.6)";
      g.lineWidth = 1;
      g.stroke();
      g.setLineDash([]);
    }
    g.fillStyle = "#fff";
    g.textBaseline = "middle";
    g.fillText(text, x + size * 0.65, y + h / 2 + 0.5);
  }

  private caption(g: CanvasRenderingContext2D, x: number, y: number, text: string, max: number) {
    g.font = `500 10.5px ${FONT}`;
    let t = text;
    if (g.measureText(t).width > max) {
      while (t.length > 4 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
      t = t.trimEnd() + "…";
    }
    const w = g.measureText(t).width + 10;
    g.fillStyle = "rgba(28,26,36,0.5)";
    this.round(g, x - w / 2, y, w, 14, 7);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.fillText(t, x, y + 7.5);
    g.textAlign = "left";
  }

  /** Name, plus the area in its own colour when the agent works in a named area. */
  private nameTag(g: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string, area?: string | null, small = this.compact()) {
    // Zoomed out to the whole office: just the name, small, so neighbours' tags don't collide.
    if (small) {
      g.font = `600 9px ${FONT}`;
      const w = g.measureText(text).width + 8;
      g.fillStyle = bg;
      this.round(g, x - w / 2, y, w, 12, 6);
      g.fill();
      g.fillStyle = "#fff";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, x, y + 6.5);
      g.textAlign = "left";
      return;
    }
    g.font = `600 11px ${FONT}`;
    const nw = g.measureText(text).width + 12;
    g.font = `600 10.5px ${FONT}`;
    const aw = area ? g.measureText(area).width + 11 : 0;
    const left = x - (nw + aw) / 2;
    g.textBaseline = "middle";
    if (area) {
      g.fillStyle = areaColor(area);
      this.round(g, left, y, nw + aw, 16, 8);
      g.fill();
      g.fillStyle = "#fff";
      g.fillText(area, left + nw + 5, y + 8.5);
    }
    g.fillStyle = bg;
    this.round(g, left, y, nw, 16, area ? [8, 0, 0, 8] : 8);
    g.fill();
    g.font = `600 11px ${FONT}`;
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.fillText(text, left + nw / 2, y + 8.5);
    g.textAlign = "left";
  }

  /**
   * A person's emote, if one is showing: to the upper right of their head (CSS px x, head), just
   * right of where a badge sits (badges reach 13 px either side of x and 2–26 px above the head),
   * so both show at once. Drawn in device pixels at a whole number of them per sprite pixel, scaled
   * and faded by emotePhase: a pop, or a still fade under Reduce Motion.
   */
  private emote(g: CanvasRenderingContext2D, id: string, x: number, head: number, clock: number) {
    const e = this.emotes.get(id);
    if (!e) return;
    const ph = emotePhase(Math.max(0, clock - e.start), this.calm);
    if (!ph) {
      this.emotes.delete(id);
      return;
    }
    const img = emoteSprite(e.emote);
    const dpr = this.dpr;
    // Device px per sprite px at full size: with the zoom, but kept between 2 and 3 CSS px, about a
    // badge's size, so it reads when zoomed out and doesn't dwarf the badge zoomed in.
    const full = Math.min(Math.round(3 * dpr), Math.max(Math.round(2 * dpr), Math.round(this.scale())));
    const m = Math.max(1, Math.round(full * ph.scale));
    // Anchored at the bottom centre of its full-size box, so the pop grows out of one spot.
    const cx = Math.round((x + 16) * dpr + (img.width * full) / 2);
    const bottom = Math.round((head - 8) * dpr);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = Math.max(0, Math.min(1, ph.alpha));
    g.drawImage(img, cx - Math.round((img.width * m) / 2), bottom - img.height * m, img.width * m, img.height * m);
    g.restore();
  }

  private badge(g: CanvasRenderingContext2D, x: number, y: number, mark: string, now: number) {
    const bob = !this.calm && (mark === "?" || mark === "!") ? Math.round(Math.sin(now / 220) * 2) : 0;
    const w = mark === "dots" ? 26 : 20;
    const top = y - 20 + bob;
    g.fillStyle = "#fff";
    g.strokeStyle = "#2a2433";
    g.lineWidth = 1.5;
    this.round(g, x - w / 2, top, w, 18, 9);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(x - 4, top + 17);
    g.lineTo(x, top + 22);
    g.lineTo(x + 3, top + 17);
    g.fill();
    if (mark === "dots") {
      const phase = Math.floor(now / 300) % 3;
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i === phase ? "#2b6d93" : "#9cc1d6";
        g.fillRect(x - 7 + i * 6, top + 8, 3, 3);
      }
      return;
    }
    g.fillStyle = mark === "✓" ? STATUS.doneInk : STATUS.needsTag;
    g.font = `800 12px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(mark, x, top + 9.5);
    g.textAlign = "left";
  }

  private speech(g: CanvasRenderingContext2D, x: number, y: number, text: string, needs: boolean) {
    g.font = `500 12.5px ${FONT}`;
    const maxW = 230;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (g.measureText(next).width > maxW && cur) {
        lines.push(cur);
        cur = word;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    if (lines.length > 3) {
      lines.length = 3;
      lines[2] = lines[2].replace(/\s*\S*$/, "") + "…";
    }
    const w = Math.min(maxW, Math.max(...lines.map((ln) => g.measureText(ln).width))) + 20;
    const h = lines.length * 17 + 14;
    const top = y - h - 8;
    g.fillStyle = "#fffdf8";
    g.strokeStyle = needs ? STATUS.needsTag : "#2a2433";
    g.lineWidth = 2;
    this.round(g, x - w / 2, top, w, h, 8);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(x - 6, top + h - 1);
    g.lineTo(x, top + h + 7);
    g.lineTo(x + 5, top + h - 1);
    g.fill();
    g.fillStyle = "#2a2433";
    g.textBaseline = "top";
    lines.forEach((ln, i) => g.fillText(ln, x - w / 2 + 10, top + 8 + i * 17));
  }

  private round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  }
}
