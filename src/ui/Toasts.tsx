import { useEffect, useRef, useState } from "react";
import { CosRequest, GameView } from "../api";
import { achievement } from "../game/achievements";
import { nextToasts } from "../game/toasts";
import { unlockLine } from "../campus/decor";

interface Toast {
  id: string;
  text: string;
  agentId: string | null;
  failed: boolean;
  /** An achievement: its button opens the Agency Book. */
  earned?: boolean;
  /** A second line: the decoration the achievement unlocked, if it did. */
  extra?: string;
}

/** Briefly announces what the chief of staff did with each hand-off, and each achievement newly
 * earned (in the game's "on" mode, held back while anyone needs you). */
export function Toasts({
  requests,
  onGo,
  game,
  busy,
  connected,
  onBook,
}: {
  requests: CosRequest[];
  onGo: (agentId: string) => void;
  game: GameView | null;
  busy: boolean;
  connected: boolean;
  onBook: () => void;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seen = useRef<Map<string, string> | null>(null);
  const earned = useRef<string[] | null>(null);

  useEffect(() => {
    const step = nextToasts(earned.current, game, busy, connected);
    earned.current = step.seen;
    const fresh = step.show.map((id) => achievement(id)).filter((a) => !!a);
    if (!fresh.length) return;
    setToasts((t) => [...t, ...fresh.map((a) => ({ id: `game:${a.id}`, text: `New in the Agency Book: ${a.name}`, extra: unlockLine(a.id, game), agentId: null, failed: false, earned: true }))]);
    for (const a of fresh) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== `game:${a.id}`)), 6000);
  }, [game, busy, connected]);

  useEffect(() => {
    const prev = seen.current;
    const next = new Map(requests.map((r) => [r.id, r.state]));
    seen.current = next;
    if (!prev) return;
    const fresh = requests.filter(
      (r) => ["routed", "replied", "failed"].includes(r.state) && prev.get(r.id) !== r.state && r.result,
    );
    if (!fresh.length) return;
    setToasts((t) => [
      ...t,
      ...fresh.map((r) => ({ id: `${r.id}:${r.state}`, text: r.result!, agentId: r.agentId, failed: r.state === "failed" })),
    ]);
    for (const r of fresh) {
      const id = `${r.id}:${r.state}`;
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
    }
  }, [requests]);

  if (!toasts.length) return null;
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.failed ? " failed" : ""}`}>
          <span>
            {t.text}
            {t.extra && <span className="toast-extra">{t.extra}</span>}
          </span>
          {t.earned && (
            <button onClick={onBook} className="go">
              Open the Book
            </button>
          )}
          {t.agentId && (
            <button onClick={() => onGo(t.agentId!)} className="go">
              Go there
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
