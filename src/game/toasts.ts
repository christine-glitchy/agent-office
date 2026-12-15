// When to announce a newly earned achievement. Pure, so it can be tested without the app.
//
// - Whatever is already earned in the first snapshot that is connected and welcomed is the baseline
//   and never announced (so the backend's first-launch welcome awards never toast).
// - Only "on" mode announces; in "quiet" (or "off") new ones are taken as seen, silently.
// - While anyone needs you (an agent waiting or with a question, or the chief of staff asking), new
//   ones are held back, and announced once that clears.

import type { Agent, CosRequest, GameView } from "../api";

/** Whether anyone is waiting on the user: no celebrating over a question. */
export function someoneNeedsYou(agents: Pick<Agent, "state">[], requests: Pick<CosRequest, "state">[]): boolean {
  return agents.some((a) => a.state === "needs_you" || a.state === "waiting") || requests.some((r) => r.state === "asking");
}

export interface ToastStep {
  /** Achievement ids to announce now, oldest first. */
  show: string[];
  /** Every id accounted for (the baseline plus everything announced or passed over); null until the baseline is taken. */
  seen: string[] | null;
}

/**
 * The next step given what was seen so far (`null` until the baseline is taken), the game as it is
 * now, whether anyone needs the user, and whether the snapshot is connected (the baseline waits for
 * the first connected snapshot whose game has been welcomed).
 */
export function nextToasts(seen: string[] | null, game: GameView | null | undefined, busy: boolean, connected = true): ToastStep {
  if (!game || (seen === null && (!connected || !game.welcomed))) return { show: [], seen };
  const earned = Object.keys(game.milestones);
  if (seen === null) return { show: [], seen: earned };
  const known = new Set(seen);
  const fresh = earned.filter((id) => !known.has(id)).sort((a, b) => game.milestones[a] - game.milestones[b] || a.localeCompare(b));
  if (!fresh.length) return { show: [], seen };
  if (game.mode !== "on") return { show: [], seen: [...seen, ...fresh] };
  if (busy) return { show: [], seen };
  return { show: fresh, seen: [...seen, ...fresh] };
}
