// The characters people in the office can look like. Every agent can always be drawn the office's
// own way, from their name. Character collections, cut from your own sprite sheets by
// scripts/import-characters.py into the app data folder (`characters/<collection>/`, kept on your
// Mac, never in the app or the repo), add their characters to the gallery. They're read when the
// app starts and when you press Reload in the gallery. Without any, the gallery has only the drawn
// look, and everyone keeps the look they had saved, so it comes back when the collection does.

import { api } from "../api";
import { type Frames, P, canvas, currentTheme, outlined } from "../office/art";
import { type Character, type Collection, type Index, MAX_SHEET, type ParsedPack, type RawPack, clipRect, handOutIds, indexCollections, parseAll } from "./manifest";

export type { Character, Collection } from "./manifest";

/** The look drawn from a person's name, as the office always has. */
export const DRAWN = "drawn";

/** Saves (or, with null, removes) the name you gave a character, by its full id. */
export const saveCharacterName = (fullId: string, name: string | null) => api.setCharacterName(fullId, name);

const EMPTY: Index = { collections: [], byId: new Map(), errors: [], warnings: [] };
let index: Index = EMPTY;
/** Sheets by collection id, then file name, copied into canvases once decoded so the data URLs
 * they came in can go (Reload fetches them again). */
let images = new Map<string, Map<string, HTMLCanvasElement>>();
/** Bumped whenever a new set of collections is swapped in, so everything drawn from them is redrawn. */
let generation = 0;
/** Bumped on any change the gallery shows (a new set, or a failed Reload's message). */
let version = 0;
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
export const charactersVersion = () => version;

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

async function decode(p: ParsedPack): Promise<{ collection: Collection; sheets: Map<string, HTMLCanvasElement>; warnings: string[] }> {
  const c = p.collection;
  const warnings: string[] = [];
  const files = [...new Set(c.characters.map((ch) => ch.sheet))];
  const sheets = new Map<string, HTMLCanvasElement>();
  for (const f of files) {
    const img = await loadImage(p.sheets[f]);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (w < 1 || h < 1 || w > MAX_SHEET || h > MAX_SHEET) throw new Error(`${f} is ${w}×${h}; sheets can be at most ${MAX_SHEET}×${MAX_SHEET}`);
    const [cv, g] = canvas(w, h);
    g.drawImage(img, 0, 0);
    sheets.set(f, cv);
  }
  const characters = c.characters.flatMap((ch) => {
    const sh = sheets.get(ch.sheet)!;
    const body = clipRect(ch.body, sh.width, sh.height);
    const portrait = clipRect(ch.portrait, sh.width, sh.height);
    if (!body || !portrait) {
      warnings.push(`${c.id}: ${ch.local} is outside its sheet`);
      return [];
    }
    return [{ ...ch, body, portrait }];
  });
  if (!characters.length) throw new Error("has no characters inside its sheet");
  return { collection: { ...c, characters }, sheets, warnings };
}

function changed(redraw: boolean) {
  if (redraw) {
    generation++;
    cache.clear();
    fulls.clear();
    portraits.clear();
  }
  version++;
  for (const f of listeners) f();
}

/** Which read is the latest: an older one finishing late never overwrites a newer one. */
let seq = 0;

/** Reads the collections, decodes their sheets, and only then swaps them in, so nobody changes
 * looks halfway. A collection whose sheet won't load is left out with a reason. If reading fails on
 * a Reload, what's showing stays and the gallery says why. Nothing here ever stops the office from
 * opening. */
async function load(reload: boolean): Promise<void> {
  const mine = ++seq;
  let raw: RawPack[];
  try {
    raw = (await api.characterPacks()) ?? [];
  } catch (e) {
    if (mine !== seq) return;
    const error = `Couldn't read the character collections: ${String(e)}`;
    console.warn("characters:", error);
    if (reload) {
      index = { ...index, errors: [error] };
      changed(false);
    } else {
      index = { ...EMPTY, errors: [error] };
      images = new Map();
      changed(true);
    }
    return;
  }
  const parsed = parseAll(raw);
  const errors = [...parsed.errors];
  const warnings = [...parsed.warnings];
  const imgs = new Map<string, Map<string, HTMLCanvasElement>>();
  const kept: Collection[] = [];
  if (typeof Image !== "undefined") {
    const results = await Promise.allSettled(parsed.packs.map(decode));
    results.forEach((r, i) => {
      const c = parsed.packs[i].collection;
      if (r.status === "rejected") errors.push(`${c.name}: its sheet ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
      else {
        kept.push(r.value.collection);
        imgs.set(c.id, r.value.sheets);
        warnings.push(...r.value.warnings);
      }
    });
  } else kept.push(...parsed.packs.map((p) => p.collection)); // No canvas in the tests: the index alone.
  if (mine !== seq) return;
  // Indexed only now, so a legacy collection whose sheet failed doesn't decide who answers to bare ids.
  const next = indexCollections(kept);
  index = { ...next, errors: [...errors, ...next.errors], warnings: [...warnings, ...next.warnings] };
  for (const e of index.errors) console.warn("characters:", e);
  for (const w of index.warnings) console.warn("characters:", w);
  images = imgs;
  changed(true);
}

// Never wait forever: an old backend without the command, or a stuck read, leaves everyone drawn
// (and a stuck Reload stops spinning). A read that finishes later still applies if it's the latest.
const TIMEOUT = 10_000;
function withTimeout(p: Promise<void>) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<void>((done) => (t = setTimeout(done, TIMEOUT)))]).finally(() => clearTimeout(t));
}

let first: Promise<void> | null = null;
/** The collections, read once at start (on first call, so the browser preview can install its mock
 * backend first). The office waits for them so nobody changes looks as they arrive. */
export function charactersReady(): Promise<void> {
  first ??= withTimeout(load(false).catch((e) => console.warn("characters:", e)));
  return first;
}

/** Reads the collections again (the gallery's Reload button). */
export const reloadCharacters = (): Promise<void> => withTimeout(load(true));

// --- Drawing ---

const sheetOf = (c: Character) => images.get(c.collection)?.get(c.sheet) ?? null;

/** Where the top of a frame's figure is, in its pixels, for hanging speech bubbles above heads. */
const tops = new WeakMap<HTMLCanvasElement, number>();
export const frameTop = (img: HTMLCanvasElement) => tops.get(img) ?? 1;

function cut(c: Character, sheet: HTMLCanvasElement): HTMLCanvasElement {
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
// Where a breath stretches a pack figure, as a share of its height from the top: below a chibi's
// big head, in the body, well above the feet.
const BREATH = 0.62;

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
    // One front view serves down, up and right alike, so they share one canvas (and its frameTop).
    f[`down-${k}`] = f[`up-${k}`] = f[`right-${k}`] = frame(w, h, stand, 1 - lift);
    f[`left-${k}`] = frame(w, h, stand, 1 - lift, true);
  }
  // Standing still, breathing in (C-P5): everything above the middle of the body one pixel higher,
  // the row at the middle doubled to close the gap, the legs and feet where they were. Same canvas,
  // so the figure stays bottom-centred; its top is a pixel higher, like a walking step's. No blink:
  // a front view cut from a sheet has no eyes-closed drawing (supplied poses are part B).
  const mid = Math.min(h - 1, Math.max(1, Math.round(h * BREATH)));
  const breathe = (g: CanvasRenderingContext2D) => {
    g.drawImage(body, 0, 0, w, mid + 1, 0, 0, w, mid + 1);
    g.drawImage(body, 0, mid, w, h - mid, 0, mid + 1, w, h - mid);
  };
  f["down-idle"] = f["up-idle"] = f["right-idle"] = frame(w, h, breathe, 0);
  f["left-idle"] = frame(w, h, breathe, 0, true);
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
