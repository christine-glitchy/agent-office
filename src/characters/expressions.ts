// Life on the campus (C-P5 and C-P6, part A of D39): when someone standing still breathes or
// blinks, which tiny emote pops over a head when an agent's state really changes, and how that pop
// plays out. Everything here is pure, so `world.ts` only asks and draws.

import type { AgentState } from "../api";
import { hash as hashId } from "./looks";

export type Emote = "note" | "sparkle" | "zzz" | "heart";

/** How long an emote shows. */
export const EMOTE_MS = 2000;
/** How long an agent sits idle before a zzz (once per idle stretch; the caller keeps track). */
export const ZZZ_AFTER_MS = 10 * 60 * 1000;

// --- Breathing and blinking ---

/** A small integer hash (two rounds of a multiply-xorshift), so a seed and a cycle number give the
 * same answer every time. */
function hash(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b | 0, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

// Each walker lives in cycles of their own length, 4.4 to 5.6 s. In every cycle they breathe once
// (0.8 s, starting somewhere in the first 0.4 s), then blink once, 2 to 2.8 s into the cycle, well
// after the breath has ended and well before the next one. So breaths come every 4 to 6 s, blinks
// every 3.6 to 6.4 s, and the two never meet. The quiet 4-a-second redraw sees every breath for
// three or four ticks and every blink for one or two.
const CYCLE_MIN = 4400;
const CYCLE_SPREAD = 1200;
const IDLE_MS = 800;
const IDLE_JITTER = 400;
// A little longer than a quiet tick (about 267 ms on a 60 Hz display), so no blink falls between two.
const BLINK_MS = 300;
const BLINK_AT = 2000;
const BLINK_JITTER = 800;

/** Which standing frame suffix to show: "0" most of the time, "idle" for ~0.8 s every 4–6 s,
 *  "blink" for ~300 ms (one or two slow ticks) every 3–7 s. t in ms, seed per walker (any integer).
 *  Deterministic and pure; different seeds are out of step. Blink never overlaps idle. */
export function idleFrame(t: number, seed: number): "0" | "idle" | "blink" {
  if (!Number.isFinite(t)) return "0";
  const s = seed | 0;
  const cycle = CYCLE_MIN + (hash(s, 1) % (CYCLE_SPREAD / 50 + 1)) * 50;
  const local = t + (hash(s, 2) % cycle);
  const n = Math.floor(local / cycle);
  const u = local - n * cycle;
  const start = (hash(s, n * 2 + 3) % (IDLE_JITTER / 50)) * 50;
  if (u >= start && u < start + IDLE_MS) return "idle";
  const blink = BLINK_AT + (hash(s, n * 2 + 4) % (BLINK_JITTER / 50)) * 50;
  if (u >= blink && u < blink + BLINK_MS) return "blink";
  return "0";
}

/** A walker's seed for idleFrame: a stable integer from their id (FNV-1a, as the hand-out uses). */
export function seedOf(id: string): number {
  return hashId(id) | 0;
}

// --- Emotes ---

/** Whether an agent is resting (D40): idle, or done and already read (no ✓ showing). The backend
 *  keeps an agent that has replied as `done` from then on, so a read `done` is how most agents rest.
 *  The caller times a resting stretch from when this turns true and passes that as `idleFor`. */
export function resting(a: { state: AgentState; unread: boolean }): boolean {
  return a.state === "idle" || (a.state === "done" && !a.unread);
}

/** Emote for a state change seen between two snapshots. prev undefined (first sighting, app start,
 *  character reload) → null. starting|idle|done → working: "note" (D40: a replied agent shows
 *  `done` until it works again). working → done: "sparkle". prev === next, both "idle" or both
 *  "done", with idleFor >= ZZZ_AFTER_MS: "zzz". idleFor is the length of the current resting
 *  stretch (see `resting`), so the caller passes it for `done` only once the reply is read (no ✓),
 *  and makes the zzz once per stretch. Never anything when next is needs_you or waiting (and
 *  needs_you|waiting → working gives nothing). Otherwise null. idleFor in ms. */
export function emoteFor(prev: AgentState | undefined, next: AgentState, idleFor: number): Emote | null {
  if (prev === undefined) return null;
  // Needs-you and waiting have their own badges and must stay the strongest signal on screen.
  if (next === "needs_you" || next === "waiting") return null;
  if (next === "working" && (prev === "starting" || prev === "idle" || prev === "done")) return "note";
  if (next === "done" && prev === "working") return "sparkle";
  if (prev === next && (next === "idle" || next === "done") && idleFor >= ZZZ_AFTER_MS) return "zzz";
  return null;
}

// The pop: half size for the first tick, full size until the last half-second, then fading out.
// The grow is one quiet tick long so the 4-a-second redraw always catches it.
const GROW_MS = 250;
const FADE_MS = 500;

/** The 3-step pop at age ms (0..EMOTE_MS): grow, hold, fade. calm (Reduce Motion): scale 1
 *  throughout, only alpha fades. Returns null when age >= EMOTE_MS. scale is 0.5 or 1, alpha 0..1. */
export function emotePhase(age: number, calm: boolean): { scale: number; alpha: number } | null {
  if (!(age < EMOTE_MS)) return null; // Also null for NaN.
  const a = Math.max(0, age);
  const fadeFrom = EMOTE_MS - FADE_MS;
  const alpha = a < fadeFrom ? 1 : Math.max(0, Math.min(1, (EMOTE_MS - a) / FADE_MS));
  const scale = !calm && a < GROW_MS ? 0.5 : 1;
  return { scale, alpha };
}
