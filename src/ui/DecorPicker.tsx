// What stands in a decoration spot (D42): one picker, opened by E at a spot on the campus or from
// Characters → Places. "As it was" (the spot's own prop), the original decorations (unearned ones
// faded, with how to earn them), and "A character…": a standee, poster or plush of anyone.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Snapshot, api } from "../api";
import { DECORATIONS, type Extra, SPOTS, available, howToGet, listed, resolve, seasonal, spotInfo, whereIs } from "../campus/decor";
import { decorSprite, plushSprite } from "../campus/decor-art";
import { canvas, currentTheme, propSprite } from "../office/art";
import { portraitFor } from "../characters/looks";
import { type Character, character, charactersVersion, collections, displayName, hasPack, onCharacters, spriteFrames, spriteFull, spritePortrait } from "../characters/registry";
import { themeDef } from "../themes";
import { Dialog, addEscapeStep } from "./Dialog";

type Pic = { src: string; w: number; h: number } | null;

/** Pictures for the cards, as data URLs, by theme and what they show: drawn once, not per render. */
const PICS = new Map<string, Pic>();
function pic(key: string, draw: () => HTMLCanvasElement | null | undefined): Pic {
  const k = `${currentTheme()}:${key}`;
  if (!PICS.has(k)) {
    let p: Pic = null;
    try {
      const c = draw();
      if (c) {
        const t = trim(c);
        p = { src: t.toDataURL(), w: t.width, h: t.height };
      }
    } catch (e) {
      console.warn(`Couldn't draw ${key}:`, e);
    }
    PICS.set(k, p);
  }
  return PICS.get(k)!;
}

/** The picture without the empty rows and columns round it, so it can be shown larger. */
function trim(c: HTMLCanvasElement): HTMLCanvasElement {
  const g = c.getContext("2d");
  if (!g || !c.width || !c.height) return c;
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (d[(y * c.width + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) return c;
  const [out, og] = canvas(x1 - x0 + 1, y1 - y0 + 1);
  og.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

const PROP_NAMES: Record<string, string> = { "plant-big": "Plant", "plant-small": "Plant", lightstick: "Lightstick", plush: "Plush", "flower-box": "Flower box" };
const KINDS = [
  { id: "standee", label: "Standee" },
  { id: "poster", label: "Poster" },
  { id: "plush", label: "Plush" },
] as const;
type CharKind = (typeof KINDS)[number]["id"];

const cosLabel = (snap: Snapshot) => snap.cosName.trim() || "the chief of staff";

/** What a value shows, in words and as a picture; null for a value that can't be shown (the
 * spot's default stands there instead). */
export function describe(value: string, snap: Snapshot): { label: string; pic: Pic } | null {
  const s = resolve(value);
  if (!s) return null;
  if (s.kind === "prop") return { label: PROP_NAMES[s.prop] ?? "As it was", pic: pic(`prop:${s.prop}`, () => propSprite(s.prop)?.img) };
  if (s.kind === "person") {
    const src = s.who === "you" ? portraitFor("you") : portraitFor({ name: snap.cosName, role: "cos" });
    return { label: s.who === "you" ? "Your standee" : `${cosLabel(snap)}'s standee`, pic: { src, w: 32, h: 32 } };
  }
  if (s.kind === "item") {
    const item = DECORATIONS.find((d) => d.id === s.id);
    return item ? { label: item.name, pic: pic(`item:${s.id}`, () => decorSprite(s.id)?.img) } : null;
  }
  const c = character(s.char);
  if (!c || !spriteFrames(c)) return null;
  const name = displayName(c);
  const what = s.kind === "standee" ? "Standee" : s.kind === "poster" ? "Poster" : "Plush";
  const p =
    s.kind === "poster"
      ? (() => {
          const src = spritePortrait(c);
          return src ? { src, w: c.portrait[2], h: c.portrait[3] } : null;
        })()
      : s.kind === "plush"
        ? pic(`plush:${c.fullId}`, () => plushSprite(spriteFrames(c)!["down-0"]).img)
        : (() => {
            const src = spriteFull(c);
            return src ? { src, w: c.body[2], h: c.body[3] } : null;
          })();
  return { label: `${what} of ${name}`, pic: p };
}

/** What a spot shows now: its saved value if that can be shown, otherwise its default. */
export function shownAt(spot: string, snap: Snapshot): { value: string | null; label: string; pic: Pic } {
  const info = spotInfo(spot);
  const saved = snap.wardrobe?.decor?.[spot];
  const d = saved != null ? describe(saved, snap) : null;
  if (d && saved !== info?.default) return { value: saved!, ...d };
  const def = info ? describe(info.default, snap) : null;
  return { value: null, label: def?.label ?? "As it was", pic: def?.pic ?? null };
}

/** A picture at a whole-pixel scale that fits `box` px high (at most 4×). */
function Thumb({ p, box, faded }: { p: Pic; box: number; faded?: boolean }) {
  if (!p) return <span className="decor-thumb empty" style={{ width: box, height: box }} aria-hidden="true" />;
  const k = Math.max(1, Math.min(4, Math.floor(box / p.h), Math.floor((box + 12) / p.w)));
  return <img className={`decor-thumb${faded ? " faded" : ""}`} src={p.src} alt="" style={{ width: p.w * k, height: p.h * k }} draggable={false} />;
}

/** The picker's cards, for one spot. Choosing a card places it at once and saves. */
export function DecorPicker({ snap, spot, onStep }: { snap: Snapshot; spot: string; onStep?: (choosingCharacter: boolean) => void }) {
  useSyncExternalStore(onCharacters, charactersVersion);
  const info = spotInfo(spot);
  const decor = snap.wardrobe?.decor ?? {};
  const game = snap.game ?? null;
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Saved, but not back in a snapshot yet.
  const [mine, setMine] = useState<{ value: string | null } | null>(null);
  const [chars, setChars] = useState<CharKind | null>(null);
  const charsRef = useRef(chars);
  charsRef.current = chars;

  const stepOnRef = useRef(onStep);
  stepOnRef.current = onStep;
  // Escape while choosing a character goes back a step, not out of the picker: the card asks its
  // steps first (whenever this mounted, even inside an already open gallery).
  useEffect(
    () =>
      addEscapeStep(() => {
        if (!charsRef.current) return false;
        setChars(null);
        stepOnRef.current?.(false);
        return true;
      }),
    [],
  );

  // Focus follows the step: into the character step's first control when it opens (the card you
  // clicked has gone), and back onto "A character…" when it closes.
  const stepRef = useRef<HTMLDivElement>(null);
  const charCardRef = useRef<HTMLButtonElement>(null);
  const wasChoosing = useRef(false);
  useEffect(() => {
    const choosing = chars !== null;
    if (choosing === wasChoosing.current) return;
    wasChoosing.current = choosing;
    if (choosing) (stepRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ?? stepRef.current?.querySelector("button"))?.focus();
    else charCardRef.current?.focus();
  }, [chars]);

  if (!info) return <p className="warn">This spot isn't on the campus any more.</p>;
  const now = shownAt(spot, snap);
  const current = mine ? mine.value : now.value;
  const campus = themeDef(snap.theme).campus;

  const place = async (value: string | null, label: string) => {
    setError(null);
    setStatus(null);
    setBusy(value ?? "");
    try {
      await api.setDecor(spot, value);
      setMine({ value });
    } catch (e) {
      setError(value ? `Couldn't place ${label}: ${String(e)}` : `Couldn't put this spot back as it was: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const spotName = (id: string) => spotInfo(id)?.name ?? id;
  const def = describe(info.default, snap);

  const itemCard = (d: Extra) => {
    const value = `item:${d.id}`;
    const open = available(d, game);
    const here = current === value;
    const from = whereIs(decor, value);
    const elsewhere = open && !here && from && from !== spot ? from : null;
    const line = !open ? `☆ ${howToGet(d)}` : here ? "Here now" : elsewhere ? `In ${spotName(elsewhere)} · moves here` : " ";
    return (
      <button
        key={d.id}
        className={`chars-card decor-card${open ? "" : " locked"}`}
        aria-pressed={here}
        aria-disabled={!open || undefined}
        aria-busy={busy === value || undefined}
        aria-label={`${d.name}. ${open ? (here ? "Here now" : elsewhere ? `In ${spotName(elsewhere)}, moves here` : "Place it here") : `${seasonal(d) ? "Not here yet" : "Not yet earned"}. ${howToGet(d)}`}`}
        onClick={() => (open ? !here && place(value, `the ${d.name.toLowerCase()}`) : setStatus(`${seasonal(d) ? "Not here yet" : "Not yet earned"}. ${howToGet(d)}.`))}
      >
        <span className="chars-figure decor-figure">
          <Thumb p={pic(value, () => decorSprite(d.id)?.img)} box={88} faded={!open} />
        </span>
        <b>{d.name}</b>
        <span className={open ? "quiet" : "decor-earn"}>{line}</span>
      </button>
    );
  };

  const charValue = current && /^(standee|poster|plush):/.test(current) ? current : null;
  const charNow = charValue ? describe(charValue, snap) : null;

  const charCard = (c: Character, kind: CharKind) => {
    const value = `${kind}:${c.id}`;
    const here = current === value;
    const name = displayName(c);
    // No picture (its sheet isn't loaded): the empty thumb, never an <img> without a source.
    const src = kind === "poster" ? spritePortrait(c) : spriteFull(c);
    const p = src ? { src } : null;
    return (
      <button key={c.fullId} className="chars-card decor-card" aria-pressed={here} aria-busy={busy === value || undefined} onClick={() => !here && place(value, `a ${kind} of ${name}`)}>
        {/* As the gallery shows characters. */}
        <span className="chars-figure">{p ? <img src={p.src} alt="" /> : <span className="decor-thumb empty" aria-hidden="true" />}</span>
        <b>{name}</b>
        <span className="quiet">{here ? "Here now" : " "}</span>
      </button>
    );
  };

  return (
    <div className="decor-picker">
      {!campus && <p className="quiet chars-note">Decorations show on the campus themes. SUMMER's dream house keeps its own look, and what you place here waits for you.</p>}
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      <p className={status ? "decor-status" : "sr-only"} role="status">
        {status ?? ""}
      </p>

      {chars ? (
        <>
          <div className="chars-toolbar" ref={stepRef}>
            <div className="seg" role="group" aria-label="Kind of decoration">
              {KINDS.map((k) => (
                <button key={k.id} aria-pressed={chars === k.id} onClick={() => setChars(k.id)}>
                  {k.label}
                </button>
              ))}
            </div>
            <button
              className="btn ghost"
              onClick={() => {
                setChars(null);
                onStep?.(false);
              }}
            >
              Back
            </button>
          </div>
          {!hasPack() && (
            <p className="quiet chars-note">Characters from a collection can stand here. Add one in Characters (Reload collections) and they'll be listed.</p>
          )}
          {collections().map((col) => {
            const shown = col.characters.filter((c) => !c.retired || current?.endsWith(`:${c.id}`));
            if (!shown.length) return null;
            return (
              <section key={col.id} className="chars-collection" aria-labelledby={`decor-col-${col.id}`}>
                <h3 className="chars-group" id={`decor-col-${col.id}`}>
                  {col.name}
                </h3>
                <div className="chars-grid">{shown.map((c) => charCard(c, chars))}</div>
              </section>
            );
          })}
        </>
      ) : (
        <>
          <div className="chars-grid">
            <button className="chars-card decor-card" aria-pressed={current === null} aria-busy={busy === "" || undefined} onClick={() => current !== null && place(null, "")}>
              <span className="chars-figure decor-figure">
                <Thumb p={def?.pic ?? null} box={88} />
              </span>
              <b>As it was</b>
              <span className="quiet">{current === null ? "Here now" : (def?.label ?? " ")}</span>
            </button>
            <button
              ref={charCardRef}
              className="chars-card decor-card"
              aria-pressed={!!charValue}
              onClick={() => {
                setChars(charValue ? (charValue.split(":")[0] as CharKind) : "standee");
                onStep?.(true);
              }}
            >
              <span className="chars-figure decor-figure">
                <Thumb p={charNow?.pic ?? null} box={88} />
              </span>
              <b>A character…</b>
              <span className="quiet">{charNow ? charNow.label : "Standee, poster or plush"}</span>
            </button>
          </div>
          <h3 className="chars-group decor-head">Decorations</h3>
          <div className="chars-grid">{listed(game).map(itemCard)}</div>
        </>
      )}
    </div>
  );
}

/** The picker as its own card, from E at a spot on the campus. */
export function DecorDialog({ snap, spot, onClose }: { snap: Snapshot; spot: string; onClose: () => void }) {
  const info = spotInfo(spot);
  const now = shownAt(spot, snap);
  return (
    <Dialog
      label={`Decorate: ${info?.name ?? spot}`}
      wide
      onClose={onClose}
      head={
        <span className="portrait t-empty decor-head-pic" style={{ width: 52, height: 52 }} aria-hidden="true">
          <Thumb p={now.pic} box={48} />
        </span>
      }
      title={info?.name ?? "Decorate this spot"}
      sub={<span>What stands here. It's saved as soon as you choose, and walking routes never change.</span>}
      footer={
        <>
          <span className="quiet">Also in Characters (C) → Places.</span>
          <span className="spacer" />
          <button className="btn ghost" onClick={onClose} autoFocus>
            Close
          </button>
        </>
      }
    >
      <DecorPicker snap={snap} spot={spot} />
    </Dialog>
  );
}

/** Every spot, for the gallery's Places list. */
export const PLACES = SPOTS;
