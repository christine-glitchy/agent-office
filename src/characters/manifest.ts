// Reading character collections (pure: no canvas, no Tauri, so it's tested in Node).
//
// A collection is a folder in the app data folder, `characters/<id>/collection.json` next to its
// sheet(s), cut by scripts/import-characters.py. Format 2 is the current one; format 1 (the single
// pack the importer used to write into src/characters/pack/) is read as the legacy `crew` collection.
// See docs/specs/phase3-batch1.md.

export type Rect = [number, number, number, number];

export type Provenance = "original" | "imported";

export interface Character {
  /** The id a look is saved under: bare (`s01`) in the legacy collection, `<collection>:<id>` otherwise. */
  id: string;
  /** Always `<collection>:<id>`; names you give characters are saved under it. */
  fullId: string;
  /** The id inside its collection. */
  local: string;
  /** The name in the manifest (a name you gave it wins: see registry `displayName`). */
  name: string;
  collection: string;
  /** Which of the collection's sheets it's cut from. */
  sheet: string;
  /** Where the character stands in the sheet, and its portrait: x, y, w, h. */
  body: Rect;
  portrait: Rect;
  /** Still resolvable (whoever wears it keeps it) but not offered or handed out. */
  retired: boolean;
}

export interface Collection {
  id: string;
  name: string;
  provenance: Provenance;
  licence?: string;
  source?: string;
  imported?: string;
  /** May be handed out to people without a look. */
  autoAssign: boolean;
  /** Its ids are also bare (`s01`), for the looks saved before collections. */
  legacyIds: boolean;
  height: number;
  characters: Character[];
}

/** A pack as `character_packs` returns it (api.ts `Pack`), or a format-1 pack in the preview. The
 * manifest is checked here rather than trusted, so it's typed loosely. */
export interface RawPack {
  manifest: unknown;
  /** Sheet file name → image URL (a `data:` URL from the app; a dev asset URL in the preview). */
  sheets: Record<string, string>;
  /** The folder name, when the backend sends it. */
  folder?: string;
}

export type Parsed = { ok: true; collection: Collection; warnings: string[] } | { ok: false; error: string };

const ID = /^[a-z0-9-]{1,32}$/;
const LOCAL = /^[A-Za-z0-9_-]{1,32}$/;
/** Caps, so a broken or hostile manifest can't make the office build huge canvases. */
/** Characters a collection may offer (retired ones don't count, so a long-lived collection that has
 * retired many over re-imports isn't refused)... */
export const MAX_CHARACTERS = 300;
/** ...and entries its manifest may list at all, retired included. */
export const MAX_ENTRIES = 5000;
export const MAX_FIGURE = 128;
export const MAX_SHEET = 4096;
/** The collection a format-1 pack becomes. */
export const LEGACY_ID = "crew";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

function rect(v: unknown, max: number): Rect | null {
  if (!Array.isArray(v) || v.length !== 4) return null;
  if (!v.every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_SHEET)) return null;
  const [, , w, h] = v as Rect;
  if (w < 1 || h < 1 || w > max || h > max) return null;
  return v as Rect;
}

/** Reads one collection. A bad character is skipped with a warning; a bad collection is refused. */
export function parsePack(raw: RawPack): Parsed {
  const m = raw?.manifest;
  if (!isObj(m)) return { ok: false, error: "collection.json isn't a JSON object" };
  const sheets = isObj(raw.sheets) ? raw.sheets : {};
  const format = m.format ?? m.schema ?? 1;
  const warnings: string[] = [];
  let c: Omit<Collection, "characters">;
  let sheet: string;
  if (format === 1) {
    // { collection: "<display name>", height, characters: [{ id, name, body, portrait }] }, next to sheet.png.
    c = {
      id: raw.folder && ID.test(raw.folder) ? raw.folder : LEGACY_ID,
      name: str(m.collection) ?? str(m.name) ?? "Characters",
      provenance: "imported",
      autoAssign: true,
      legacyIds: true,
      height: typeof m.height === "number" ? m.height : 40,
    };
    sheet = "sheet.png";
  } else if (format === 2) {
    const id = str(m.id);
    if (!id || !ID.test(id)) return { ok: false, error: `the collection id "${String(m.id ?? "")}" isn't 1 to 32 of a-z, 0-9 and -` };
    if (raw.folder && raw.folder !== id) return { ok: false, error: `the collection id "${id}" doesn't match its folder "${raw.folder}"` };
    const prov = m.provenance ?? "imported";
    if (prov !== "original" && prov !== "imported") return { ok: false, error: `${id}: provenance must be "original" or "imported"` };
    c = {
      id,
      name: str(m.name) ?? id,
      provenance: prov,
      licence: str(m.licence),
      source: str(m.source),
      imported: str(m.imported),
      autoAssign: m.autoAssign === true,
      legacyIds: m.legacyIds === true,
      height: typeof m.height === "number" ? m.height : 40,
    };
    // The sheet's file name always comes from the manifest (the importer names them sheet-<hash>.png).
    const listed = Array.isArray(m.sheets) ? m.sheets.map(str).find(Boolean) : undefined;
    sheet = str(m.sheet) ?? listed ?? "sheet.png";
  } else return { ok: false, error: `format ${String(format)} isn't one this version reads` };

  if (!Array.isArray(m.characters)) return { ok: false, error: `${c.id}: no characters list` };
  if (m.characters.length > MAX_ENTRIES) return { ok: false, error: `${c.id}: more than ${MAX_ENTRIES} characters listed` };
  const seen = new Set<string>();
  const characters: Character[] = [];
  m.characters.forEach((ch: unknown, i: number) => {
    const where = `${c.id}, character ${i + 1}`;
    if (!isObj(ch)) return warnings.push(`${where}: not an object`);
    const local = str(ch.id);
    if (!local || !LOCAL.test(local)) return warnings.push(`${where}: bad id`);
    if (seen.has(local)) return warnings.push(`${where}: id ${local} appears twice`);
    const body = rect(ch.body, MAX_FIGURE);
    const portrait = rect(ch.portrait, MAX_FIGURE);
    if (!body || !portrait) return warnings.push(`${where} (${local}): bad body or portrait`);
    const from = str(ch.sheet) ?? sheet;
    if (!(from in sheets)) return warnings.push(`${where} (${local}): its sheet ${from} is missing`);
    seen.add(local);
    const fullId = `${c.id}:${local}`;
    characters.push({
      id: c.legacyIds ? local : fullId,
      fullId,
      local,
      name: str(ch.name) ?? local,
      collection: c.id,
      sheet: from,
      body,
      portrait,
      retired: ch.retired === true,
    });
  });
  if (!characters.length) return { ok: false, error: `${c.id}: no usable characters` };
  if (characters.filter((x) => !x.retired).length > MAX_CHARACTERS) return { ok: false, error: `${c.id}: more than ${MAX_CHARACTERS} characters` };
  return { ok: true, collection: { ...c, characters }, warnings };
}

/** A rect cut to its sheet, as drawImage always did (portraits the importer cut can run past the
 * sheet's edge), or null if nothing of it is on the sheet. */
export function clipRect(r: Rect, sheetW: number, sheetH: number): Rect | null {
  const w = Math.min(r[2], sheetW - r[0]);
  const h = Math.min(r[3], sheetH - r[1]);
  return w > 0 && h > 0 ? [r[0], r[1], w, h] : null;
}

export interface Index {
  collections: Collection[];
  /** Every id a character answers to (bare and namespaced for the legacy collection). */
  byId: Map<string, Character>;
  errors: string[];
  warnings: string[];
}

/** A collection read from its manifest, with its sheets' URLs (dropped once they're decoded). */
export interface ParsedPack {
  collection: Collection;
  sheets: Record<string, string>;
}

const byId = (a: ParsedPack, b: ParsedPack) => (a.collection.id < b.collection.id ? -1 : a.collection.id > b.collection.id ? 1 : 0);

/** Step 1: reads every pack, in collection id order. A broken one, or a second with the same id, is
 * set aside with a reason. */
export function parseAll(raw: RawPack[]): { packs: ParsedPack[]; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const packs: ParsedPack[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    const p = parsePack(r);
    if (!p.ok) errors.push(p.error);
    else {
      warnings.push(...p.warnings);
      packs.push({ collection: p.collection, sheets: r.sheets });
    }
  }
  packs.sort(byId);
  const seen = new Set<string>();
  const out = packs.filter(({ collection: c }) => {
    if (!seen.has(c.id)) return seen.add(c.id);
    errors.push(`${c.id}: two collections have this id; only the first is used`);
    return false;
  });
  return { packs: out, errors, warnings };
}

/** Step 2: indexes the collections that made it (in the app, the ones whose sheets decoded), so
 * which one answers to bare ids is decided only among those. */
export function indexCollections(cols: Collection[]): Index {
  const out: Index = { collections: [], byId: new Map(), errors: [], warnings: [] };
  let legacy = false;
  for (let c of [...cols].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (c.legacyIds && legacy) {
      // Only one collection may answer to bare ids, or s01 would mean two characters.
      out.warnings.push(`${c.id}: only one collection can use bare ids; its ids are ${c.id}:…`);
      c = { ...c, legacyIds: false, characters: c.characters.map((ch) => ({ ...ch, id: ch.fullId })) };
    }
    legacy ||= c.legacyIds;
    out.collections.push(c);
    for (const ch of c.characters) {
      out.byId.set(ch.fullId, ch);
      if (c.legacyIds) out.byId.set(ch.local, ch);
    }
  }
  return out;
}

/** Both steps, without decoding anything. */
export function buildIndex(raw: RawPack[]): Index {
  const p = parseAll(raw);
  const i = indexCollections(p.packs.map((x) => x.collection));
  return { ...i, errors: [...p.errors, ...i.errors], warnings: [...p.warnings, ...i.warnings] };
}

/** The characters that may be handed out to people without a look: from `autoAssign` collections,
 * never retired. */
export const handOutIds = (index: Pick<Index, "collections">) =>
  index.collections.filter((c) => c.autoAssign).flatMap((c) => c.characters.filter((ch) => !ch.retired).map((ch) => ch.id));

/** The characters the gallery offers in a collection: not retired, unless someone is wearing one. */
export const offered = (c: Collection, worn: Set<string>) => c.characters.filter((ch) => !ch.retired || worn.has(ch.id));

/** The longest name you can give a character, in characters (code points), as the backend counts. */
export const NAME_MAX = 40;
/** A name cut to NAME_MAX characters, never splitting a surrogate pair (an emoji) in two. */
export const clipName = (t: string) => Array.from(t).slice(0, NAME_MAX).join("");
