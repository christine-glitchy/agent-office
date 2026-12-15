// The characters people in the office can look like. Every agent can always be drawn the office's
// own way, from their name. Character collections, cut from your own sprite sheets by
// scripts/import-characters.py into the app data folder (`characters/<collection>/`, kept on your
// Mac, never in the app or the repo), add their characters to the gallery. They're read when the
// app starts and when you press Reload in the gallery. Without any, the gallery has only the drawn
// look, and everyone keeps the look they had saved, so it comes back when the collection does.

import { api } from "../api";
import { type Frames, P, canvas, currentTheme, outlined } from "../office/art";
import { type Character, type Collection, type Index, type RawPack, buildIndex, clipRect, handOutIds } from "./manifest";

export type { Character, Collection } from "./manifest";

/** The look drawn from a person's name, as the office always has. */
export const DRAWN = "drawn";

/** Saves (or, with null, removes) the name you gave a character, by its full id. */
export const saveCharacterName = (fullId: string, name: string | null) => api.setCharacterName(fullId, name);

const EMPTY: Index = { collections: [], byId: new Map(), sheets: new Map(), errors: [], warnings: [] };
let index: Index = EMPTY;
/** Sheet images by collection id, then file name. */
let images = new Map<string, Map<string, HTMLImageElement>>();
/** Bumped whenever the collections are read again, so everything drawn from them is redrawn. */
let generation = 0;
const listeners = new Set<() => void>();

/** The collections, in id order. */
export const collections = (): Collection[] => index.collections;
/** Every character in every collection, retired ones included. */
export const allCharacters = (): Character[] => index.collections.flatMap((c) => c.characters);
/** A character by any id it answers to (`s01` or `crew:s01` for the legacy collection). */
export const character = (id: string | undefined) => (id ? index.byId.get(id) : undefined);
/** The id a look is saved under, for any id a character answers to (unknown ids as they are). */
export const canonical = (id: string) => index.byId.get(id)?.id ?? id;
/** Who may be handed out to people without a look. */
export const autoAssignIds = () => handOutIds(index);
/** What went wrong reading the collections, for the gallery. */
export const loadProblems = () => ({ errors: index.errors, warnings: index.warnings });
export const hasPack = () => index.collections.length > 0;
export const charactersGeneration = () => generation;

/** Calls `f` whenever the collections are read again. */
export function onCharacters(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

// --- Names you gave characters (saved in office.json's wardrobe, by full id; a bare legacy id is read too) ---

let names: Record<string, string> = {};

/** The names you gave characters, from the snapshot. */
export function setCharacterNames(n: Record<string, string> | undefined) {
  names = n ?? {};
}

/** A character's name: the one you gave it, or the file's. */
export const customName = (c: Character) => names[c.fullId]?.trim() || names[c.id]?.trim() || null;
export const displayName = (c: Character) => customName(c) ?? c.name;

// --- Loading ---

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error("couldn't be read as an image"));
    img.src = url;
  });

/** Reads the collections, decodes their sheets, and only then swaps them in, so nobody changes
 * looks halfway. A collection whose sheet won't load is left out with a reason; nothing here ever
 * stops the office from opening. */
async function load(): Promise<void> {
  let raw: RawPack[] = [];
  const errors: string[] = [];
  try {
    raw = (await api.characterPacks()) ?? [];
  } catch (e) {
    errors.push(`Couldn't read the character collections: ${String(e)}`);
  }
  const next = buildIndex(raw);
  next.errors.unshift(...errors);
  const imgs = new Map<string, Map<string, HTMLImageElement>>();
  // No canvas in the tests: the index alone is enough there.
  if (typeof Image !== "undefined") {
    const kept: Collection[] = [];
    await Promise.all(
      next.collections.map(async (c) => {
        const files = [...new Set(c.characters.map((ch) => ch.sheet))];
        const urls = next.sheets.get(c.id) ?? {};
        try {
          const loaded = await Promise.all(files.map(async (f) => [f, await loadImage(urls[f])] as const));
          const m = new Map(loaded);
          const characters = c.characters.flatMap((ch) => {
            const img = m.get(ch.sheet)!;
            const body = clipRect(ch.body, img.naturalWidth, img.naturalHeight);
            const portrait = clipRect(ch.portrait, img.naturalWidth, img.naturalHeight);
            if (!body || !portrait) {
              next.warnings.push(`${c.id}: ${ch.local} is outside its sheet`);
              return [];
            }
            return [{ ...ch, body, portrait }];
          });
          if (!characters.length) throw new Error("has no characters inside its sheet");
          imgs.set(c.id, m);
          kept.push({ ...c, characters });
        } catch (e) {
          next.errors.push(`${c.name}: its sheet ${e instanceof Error ? e.message : String(e)}`);
        }
      }),
    );
    // Rebuild the index from what loaded, keeping the id order.
    const order = new Map(next.collections.map((c, i) => [c.id, i]));
    kept.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    next.collections = kept;
    next.byId = new Map();
    for (const c of kept)
      for (const ch of c.characters) {
        next.byId.set(ch.fullId, ch);
        if (c.legacyIds) next.byId.set(ch.local, ch);
      }
  }
  for (const e of next.errors) console.warn("characters:", e);
  for (const w of next.warnings) console.warn("characters:", w);
  index = next;
  images = imgs;
  generation++;
  cache.clear();
  fulls.clear();
  portraits.clear();
  for (const f of listeners) f();
}

// Never wait forever: an old backend without the command, or a stuck read, leaves everyone drawn.
const TIMEOUT = 10_000;
const withTimeout = (p: Promise<void>) => Promise.race([p, new Promise<void>((done) => setTimeout(done, TIMEOUT))]);

let first: Promise<void> | null = null;
/** The collections, read once at start (on first call, so the browser preview can install its mock
 * backend first). The office waits for them so nobody changes looks as they arrive. */
export function charactersReady(): Promise<void> {
  first ??= withTimeout(load().catch((e) => console.warn("characters:", e)));
  return first;
}

let reloading: Promise<void> | null = null;
/** Reads the collections again (the gallery's Reload button). */
export function reloadCharacters(): Promise<void> {
  reloading ??= load().finally(() => (reloading = null));
  return reloading;
}

// --- Drawing ---

const sheetOf = (c: Character) => images.get(c.collection)?.get(c.sheet) ?? null;

/** Where the top of a frame's figure is, in its pixels, for hanging speech bubbles above heads. */
const tops = new WeakMap<HTMLCanvasElement, number>();
export const frameTop = (img: HTMLCanvasElement) => tops.get(img) ?? 1;

function cut(c: Character, sheet: HTMLImageElement): HTMLCanvasElement {
  const [x, y, w, h] = c.body;
  const [cv, g] = canvas(w, h);
  g.drawImage(sheet, x, y, w, h, 0, 0, w, h);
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

/** Frame sets for the current theme only: outlines are drawn in the theme's colour, so a new theme
 * empties it rather than keeping every theme's frames for everyone. */
const cache = new Map<string, Frames>();
let cacheTheme: string | null = null;

/** Every pose the office needs, from one front-facing sprite: walking bobs a pixel and faces left by
 * mirroring; sitting shows them above the chair, facing you; typing and waving bob in place. */
export function spriteFrames(c: Character): Frames | null {
  const sheet = sheetOf(c);
  if (!sheet) return null;
  const theme = `${currentTheme()}:${P.outline}`;
  if (theme !== cacheTheme) {
    cache.clear();
    cacheTheme = theme;
  }
  const hit = cache.get(c.fullId);
  if (hit) return hit;
  const body = cut(c, sheet);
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
  cache.set(c.fullId, f);
  return f;
}

const portraits = new Map<string, string>();

/** A character's head and shoulders, as a data URL for <img>. */
export function spritePortrait(c: Character): string | null {
  const sheet = sheetOf(c);
  if (!sheet) return null;
  const hit = portraits.get(c.fullId);
  if (hit) return hit;
  const [x, y, w, h] = c.portrait;
  const [cv, g] = canvas(w, h);
  g.drawImage(sheet, x, y, w, h, 0, 0, w, h);
  const url = cv.toDataURL();
  portraits.set(c.fullId, url);
  return url;
}

/** Standing figures for the gallery, encoded once per character and outline colour rather than on
 * every render. */
const fulls = new Map<string, string>();

/** A character standing, for the gallery, as a data URL. */
export function spriteFull(c: Character): string | null {
  const sheet = sheetOf(c);
  if (!sheet) return null;
  const k = `${P.outline}:${c.fullId}`;
  let url = fulls.get(k);
  if (!url) fulls.set(k, (url = cut(c, sheet).toDataURL()));
  return url;
}
