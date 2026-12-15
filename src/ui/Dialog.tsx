import { ReactNode, useEffect, useRef } from "react";
import { portraitFor } from "../characters/looks";
import { type OrnamentKind, ornamentArt } from "./pixelArt";

export function Portrait({ who, size = 28, tone }: { who: { name: string; role: string }; size?: number; tone?: string }) {
  return (
    <span className={`portrait${tone ? ` t-${tone}` : ""}`} style={{ width: size, height: size }}>
      <img src={portraitFor(who)} alt="" width={size} height={size} />
    </span>
  );
}

/** The light, theme-tinted scrim behind every dialog, so the HUD steps back. It never takes a
 * click: the world and the HUD behind it work as before. */
export function Scrim() {
  return <div className="scrim" aria-hidden="true" />;
}

/** The theme's small pixel ornament (or the one asked for), for a dialog's head. */
export function Ornament({ kind }: { kind?: OrnamentKind }) {
  // At 2× its natural size, whatever its shape (the heart is shorter than the star).
  const { src, w, h } = ornamentArt(kind);
  return src ? <img className="dialog-ornament" src={src} alt="" width={w * 2} height={h * 2} draggable={false} /> : null;
}

/** The card you get when you talk to someone: a game-style dialog, every one in the same place. */
export function Dialog({
  label,
  wide,
  head,
  title,
  sub,
  onClose,
  children,
  footer,
  ornament,
  bottom,
}: {
  label: string;
  /** Room for a screen: nearly the whole window. */
  wide?: boolean;
  head: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** The head's ornament; the theme's own by default. */
  ornament?: OrnamentKind;
  /** Sit at the bottom of the window, clear of a centred notice (the quit question). */
  bottom?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Escape closes an open skill list first, not the whole card.
        if (document.querySelector(".slash-menu, .more-menu")) return;
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <>
      <Scrim />
      <section className={`dialog${wide ? " wide" : ""}${bottom ? " at-bottom" : ""}`} role="dialog" aria-label={label} ref={ref}>
      <header className="dialog-head">
        {head}
        <div className="dialog-title">
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <Ornament kind={ornament} />
        <button className="close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M2 2l8 8M10 2l-8 8" />
          </svg>
        </button>
      </header>
      <div className="dialog-body">{children}</div>
      {footer && <footer className="dialog-foot">{footer}</footer>}
      </section>
    </>
  );
}
