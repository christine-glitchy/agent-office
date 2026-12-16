// "Open everything" (D42, B3-7): one-way, after a confirmation with "Keep earning" focused first.
// In the Agency Book and in Settings → Agency game. Asked in place rather than in a second card, so
// Escape answers the question (keep earning) without closing the card it's in.

import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../api";

export function OpenAll({ open }: { open: boolean }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const askingRef = useRef(asking);
  askingRef.current = asking;
  const trigger = useRef<HTMLButtonElement>(null);

  // Escape while asking means "Keep earning", not "close the card". Registered at mount, before the
  // card's own Escape (layout effects run before its effect).
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !askingRef.current) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      setAsking(false);
      requestAnimationFrame(() => trigger.current?.focus());
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  if (open) return <p className="quiet open-all-done">Everything is open: every decoration is yours, now and later.</p>;

  const go = async () => {
    setError(null);
    setBusy(true);
    try {
      await api.openAllExtras();
      setAsking(false);
    } catch (e) {
      setError(`Couldn't open everything: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  if (!asking)
    return (
      <div className="open-all">
        <button ref={trigger} className="btn ghost" onClick={() => setAsking(true)}>
          Open everything…
        </button>
      </div>
    );

  return (
    <div className="open-all asking" role="group" aria-labelledby="open-all-q" aria-describedby="open-all-why">
      <b id="open-all-q">Open everything now?</b>
      <p id="open-all-why">
        Every decoration becomes yours for good, now and in future. You won't earn them on tour or by exploring any more, and this can't be undone.
        Firsts and the tour carry on as before.
      </p>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      <div className="open-all-actions">
        <button
          className="btn ghost"
          autoFocus
          onClick={() => {
            setAsking(false);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
        >
          Keep earning
        </button>
        <button className="btn primary" onClick={go} disabled={busy}>
          {busy ? "Opening…" : "Open everything"}
        </button>
      </div>
    </div>
  );
}
