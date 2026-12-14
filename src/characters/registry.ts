// The characters people in the office can look like. Every agent can always be drawn the office's
// own way, from their name. A character pack, cut from your own sprite sheet by
// scripts/import-characters.py into ./pack (kept on your machine, never committed), adds its
// characters to the gallery. Without a pack, the gallery has only the drawn look.

import { type Frames, P, canvas, outlined } from "../office/art";

export interface Character {
  id: string;
  name: string;
  collection: string;
  /** Where the character stands in the pack's sheet, and its portrait: x, y, w, h. */
  body: [number, number, number, number];
  portrait: [number, number, number, number];
}

interface Pack {
  collection: string;
  height: number;
  characters: Omit<Character, "collection">[];
}

/** The look drawn from a person's name, as the office always has. */
export const DRAWN = "drawn";

const json = import.meta.glob<Pack>("./pack/characters.json", { eager: true, import: "default" });
const urls = import.meta.glob<string>("./pack/sheet.png", { eager: true, query: "?url", import: "default" });
const pack = Object.values(json)[0];
const sheetURL = Object.values(urls)[0];

export const CHARACTERS: Character[] = pack ? pack.characters.map((c) => ({ ...c, collection: pack.collection })) : [];
export const COLLECTION = pack?.collection ?? null;
export const character = (id: string | undefined) => CHARACTERS.find((c) => c.id === id);

let sheet: HTMLImageElement | null = null;

/** Loads the pack's sheet, if there is one. The office waits for it so nobody changes looks as it arrives. */
export const charactersReady: Promise<void> = new Promise((done) => {
  // No pack, or nowhere to draw it (the tests run without a browser).
  if (!sheetURL || !CHARACTERS.length || typeof Image === "undefined") return done();
  const img = new Image();
  img.onload = () => {
    sheet = img;
    done();
  };
  // A broken pack leaves everyone drawn, rather than the office never opening.
  img.onerror = () => done();
  img.src = sheetURL;
});

export const hasPack = () => sheet !== null;

/** Where the top of a frame's figure is, in its pixels, for hanging speech bubbles above heads. */
const tops = new WeakMap<HTMLCanvasElement, number>();
export const frameTop = (img: HTMLCanvasElement) => tops.get(img) ?? 1;

function cut(c: Character): HTMLCanvasElement {
  const [x, y, w, h] = c.body;
  const [cv, g] = canvas(w, h);
  g.drawImage(sheet!, x, y, w, h, 0, 0, w, h);
  return cv;
}

/** A frame the size of the standing figure plus a pixel of headroom, with `draw` in it. */
function frame(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, top: number, mirror = false) {
  const [c, g] = canvas(w, h + 1);
  if (mirror) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  draw(g);
  const img = outlined({ img: c, up: 0 }).img;
  // outlined() adds a pixel all round.
  tops.set(img, top + 1);
  return img;
}

// How much of a standing figure shows above the chair when they sit: head and shoulders, and the
// top of the body. Chibi figures are mostly head.
const SEATED = 0.64;
// How far above their feet the bottom of what shows sits, so they sit in the chair, not on the floor.
const SEAT = 6;

const cache = new Map<string, Frames>();

/** Every pose the office needs, from one front-facing sprite: walking bobs a pixel and faces left by
 * mirroring; sitting shows them above the chair, facing you; typing and waving bob in place. */
export function spriteFrames(c: Character): Frames | null {
  if (!sheet) return null;
  // Outlines are drawn in the theme's colour, so a new theme means new frames.
  const key = `${P.outline}:${c.id}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const body = cut(c);
  const { width: w, height: h } = body;
  const f: Frames = {};
  for (const [k, lift] of [
    ["0", 0],
    ["1", 1],
    ["2", 1],
  ] as const) {
    const stand = (g: CanvasRenderingContext2D) => g.drawImage(body, 0, 1 - lift);
    f[`down-${k}`] = frame(w, h, stand, 1 - lift);
    f[`up-${k}`] = frame(w, h, stand, 1 - lift);
    f[`right-${k}`] = frame(w, h, stand, 1 - lift);
    f[`left-${k}`] = frame(w, h, stand, 1 - lift, true);
  }
  const shown = Math.round(h * SEATED);
  for (const [k, lift] of [
    ["0", 0],
    ["1", 1],
  ] as const) {
    const top = h + 1 - SEAT - shown - lift;
    f[`sit-${k}`] = frame(w, h, (g) => g.drawImage(body, 0, 0, w, shown, 0, top, w, shown), top);
    f[`wave-${k}`] = frame(w, h, (g) => g.drawImage(body, 0, 1 - lift), 1 - lift);
  }
  cache.set(key, f);
  return f;
}

const portraits = new Map<string, string>();

/** A character's head and shoulders, as a data URL for <img>. */
export function spritePortrait(c: Character): string | null {
  if (!sheet) return null;
  const hit = portraits.get(c.id);
  if (hit) return hit;
  const [x, y, w, h] = c.portrait;
  const [cv, g] = canvas(w, h);
  g.drawImage(sheet, x, y, w, h, 0, 0, w, h);
  const url = cv.toDataURL();
  portraits.set(c.id, url);
  return url;
}

/** A character standing, for the gallery, as a data URL. */
export function spriteFull(c: Character): string | null {
  if (!sheet) return null;
  return cut(c).toDataURL();
}
