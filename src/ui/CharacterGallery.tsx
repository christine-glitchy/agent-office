import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Snapshot, api } from "../api";
import { portraitURL } from "../office/art";
import {
  type Character,
  type Collection,
  DRAWN,
  allCharacters,
  charactersVersion,
  collections,
  customName,
  displayName,
  hasPack,
  loadProblems,
  onCharacters,
  reloadCharacters,
  saveCharacterName,
  spriteFull,
} from "../characters/registry";
import { clipName, offered } from "../characters/manifest";
import { characterOf, portraitFor } from "../characters/looks";
import { themeDef } from "../themes";
import { STAFF, staffKey, staffWho } from "../game/staff";
import { Dialog } from "./Dialog";
import { DecorPicker, PLACES, shownAt } from "./DecorPicker";

type Person = { key: string; label: string; who: { name: string; role: string } | "you"; staff?: boolean };

/** Where collections live. The importer writes there; the app only reads. */
const PACKS_DIR = "~/Library/Application Support/com.raghav.agentoffice/characters/";


/** Everyone in the office, by the key their look is saved under, then the agency staff. */
function people(snap: Snapshot) {
  const out: Person[] = [
    { key: "@you", label: "You", who: "you" },
    { key: "@cos", label: snap.cosName.trim() || "Chief of staff", who: { name: snap.cosName, role: "cos" } },
  ];
  const seen = new Set<string>();
  for (const a of snap.agents)
    if (a.role === "worker" && !seen.has(a.name)) {
      seen.add(a.name);
      out.push({ key: a.name, label: a.name, who: { name: a.name, role: "worker" } });
    }
  for (const s of STAFF) out.push({ key: staffKey(s.id), label: s.role, who: staffWho(s.id), staff: true });
  return out;
}

const PROVENANCE = { original: "Original", imported: "Imported · stays on this Mac" } as const;

function collectionTitle(c: Collection) {
  const bits = [c.source && `Source: ${c.source}`, c.licence && `Licence: ${c.licence}`, c.imported && `Imported ${c.imported}`].filter(Boolean);
  return bits.length ? bits.join("\n") : undefined;
}

/** The character gallery: pick someone, then pick who they look like. */
export function CharacterGallery({ snap, who, onClose }: { snap: Snapshot; who?: string; onClose: () => void }) {
  // Redraws when the collections are read again.
  useSyncExternalStore(onCharacters, charactersVersion);
  const list = useMemo(() => people(snap), [snap]);
  const [sel, setSel] = useState(who && list.some((p) => p.key === who) ? who : "@you");
  // A decoration spot picked under Places (instead of a person): the picker shows on the right.
  const [place, setPlace] = useState<string | null>(null);
  const pick = (key: string) => {
    setPlace(null);
    setSel(key);
  };
  const [error, setError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  // Names saved but not yet back in a snapshot: full id → name (null: back to the file's).
  const [named, setNamed] = useState<Record<string, string | null>>({});
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const editingRef = useRef(editing);
  editingRef.current = editing;

  // Escape while renaming cancels the rename, not the gallery. Registered before the dialog's own
  // Escape (layout effects run first), once.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !editingRef.current) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      setEditing(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const person = list.find((p) => p.key === sel) ?? list[0];
  const wearing = characterOf(person.who)?.id ?? DRAWN;
  // Who's wearing each character, to show on its card.
  const wornBy = new Map<string, string[]>();
  for (const p of list) {
    const id = characterOf(p.who)?.id;
    if (id) wornBy.set(id, [...(wornBy.get(id) ?? []), p.label]);
  }
  const worn = new Set(wornBy.keys());
  const dogs = themeDef(snap.theme).figures === "dogs";
  const cols = collections();
  const problems = loadProblems();
  const nameOf = (c: Character) => (c.fullId in named ? (named[c.fullId] ?? c.name) : displayName(c));

  const dress = async (id: string) => {
    setError(null);
    try {
      await api.setLook(person.key, id);
    } catch (e) {
      setError(`Couldn't change ${person.label}'s look: ${String(e)}`);
    }
  };

  const reload = async () => {
    setError(null);
    setReloading(true);
    try {
      await reloadCharacters();
    } catch (e) {
      setError(`Couldn't read the collections again: ${String(e)}`);
    } finally {
      setReloading(false);
    }
  };

  const rename = async (c: Character, text: string) => {
    setEditing(null);
    const name = clipName(text.trim());
    // An empty name, or the file's own, goes back to the file's.
    const next = !name || name === c.name ? null : name;
    if (next === customName(c) && !(c.fullId in named)) return;
    setError(null);
    setNamed((n) => ({ ...n, [c.fullId]: next }));
    try {
      await saveCharacterName(c.fullId, next);
    } catch (e) {
      setNamed((n) => {
        const { [c.fullId]: _, ...rest } = n;
        return rest;
      });
      setError(`Couldn't rename ${c.name}: ${String(e)}`);
    }
  };

  const total = allCharacters().filter((c) => !c.retired).length;
  const sub = hasPack()
    ? `${total} character${total === 1 ? "" : "s"} in ${cols.length} collection${cols.length === 1 ? "" : "s"}. Pick someone, then who they look like.`
    : "Everyone is drawn from their name. Add a character collection to dress them as your own characters.";

  const card = (c: Character) => {
    const name = nameOf(c);
    const isEditing = editing?.id === c.fullId;
    return (
      <div key={c.fullId} className="chars-card-wrap">
        <button className="chars-card" role="radio" aria-checked={wearing === c.id} onClick={() => dress(c.id)} title={name !== c.name ? `File name: ${c.name}` : undefined}>
          <span className="chars-figure">
            <img src={spriteFull(c) ?? ""} alt="" />
          </span>
          {isEditing ? <b className="chars-name-placeholder" aria-hidden="true" /> : <b>{name}</b>}
          <span className="quiet">{wornBy.get(c.id)?.join(", ") ?? " "}</span>
        </button>
        {isEditing ? (
          <input
            className="chars-rename"
            autoFocus
            value={editing.text}
            placeholder={c.name}
            aria-label={`New name for ${name}. Enter saves, Escape cancels, empty goes back to ${c.name}.`}
            onChange={(e) => setEditing({ id: c.fullId, text: clipName(e.target.value) })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                rename(c, editing.text);
              }
            }}
            onBlur={() => setEditing((cur) => (cur?.id === c.fullId ? null : cur))}
          />
        ) : (
          <button className="chars-pencil" aria-label={`Rename ${name}`} title="Rename" onClick={() => setEditing({ id: c.fullId, text: name })}>
            <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
              <path d="M8.5 1.5l2 2-6.5 6.5H2V8z" />
            </svg>
          </button>
        )}
      </div>
    );
  };

  return (
    <Dialog
      label="Characters"
      wide
      onClose={onClose}
      head={
        <span className="portrait" style={{ width: 52, height: 52 }}>
          <img src={portraitFor(person.who)} alt="" width={52} height={52} />
        </span>
      }
      title="Characters"
      sub={sub}
    >
      {dogs && <p className="quiet chars-note">In SUMMER everyone is a golden retriever. The looks you pick here show in the other themes.</p>}
      {error && <p className="warn">{error}</p>}
      {problems.errors.length > 0 && (
        <p className="warn chars-note" title={problems.errors.join("\n")}>
          {problems.errors.length === 1 ? "A collection couldn't be read" : `${problems.errors.length} collections couldn't be read`}: {problems.errors[0]}
          {problems.errors.length > 1 ? " …" : ""}
        </p>
      )}

      <div className="chars-people" role="radiogroup" aria-label="Who to dress">
        {list
          .filter((p) => !p.staff)
          .map((p) => (
            <button key={p.key} role="radio" aria-checked={!place && p.key === sel} className="chars-person" onClick={() => pick(p.key)}>
              <img src={portraitFor(p.who)} alt="" width={28} height={28} />
              <span>{p.label}</span>
            </button>
          ))}
      </div>
      <h3 className="chars-group" id="chars-staff">
        Agency staff
      </h3>
      <div className="chars-people" role="radiogroup" aria-labelledby="chars-staff">
        {list
          .filter((p) => p.staff)
          .map((p) => (
            <button key={p.key} role="radio" aria-checked={!place && p.key === sel} className="chars-person" onClick={() => pick(p.key)}>
              <img src={portraitFor(p.who)} alt="" width={28} height={28} />
              <span>{p.label}</span>
            </button>
          ))}
      </div>

      <h3 className="chars-group" id="chars-places">
        Places
      </h3>
      <div className="chars-people" role="radiogroup" aria-labelledby="chars-places">
        {PLACES.map((pl) => {
          const now = shownAt(pl.id, snap);
          return (
            <button
              key={pl.id}
              role="radio"
              aria-checked={place === pl.id}
              aria-label={`${pl.name}: ${now.value ? now.label : `as it was (${now.label.toLowerCase()})`}`}
              className="chars-person chars-place"
              onClick={() => setPlace(pl.id)}
            >
              {now.pic ? <img src={now.pic.src} alt="" height={28} /> : <span className="decor-thumb empty" aria-hidden="true" />}
              <span>{pl.name}</span>
            </button>
          );
        })}
      </div>

      {place ? (
        <>
          <div className="chars-toolbar">
            <span className="quiet">What stands at {PLACES.find((p) => p.id === place)?.name}</span>
          </div>
          <DecorPicker key={place} snap={snap} spot={place} />
        </>
      ) : (
        <>
          <div className="chars-toolbar">
            <span className="quiet">What {person.label} looks like</span>
            <button className="btn ghost" onClick={reload} disabled={reloading} title={`Read the collections in ${PACKS_DIR} again`}>
              {reloading ? "Reloading…" : "Reload collections"}
            </button>
          </div>

          <div className="chars-grid" role="radiogroup" aria-label={`What ${person.label} looks like: drawn`}>
            <div className="chars-card-wrap">
              <button className="chars-card" role="radio" aria-checked={wearing === DRAWN} onClick={() => dress(DRAWN)}>
                <span className="chars-figure drawn">
                  <img src={portraitURL(person.who === "you" ? { name: "you", role: "you" } : person.who)} alt="" />
                </span>
                <b>Drawn</b>
                <span className="quiet">The office's own look, from their name</span>
              </button>
            </div>
          </div>

          {cols.map((col) => {
            const shown = offered(col, worn);
            return (
              <section key={col.id} className="chars-collection" aria-labelledby={`chars-col-${col.id}`}>
                <h3 className="chars-group chars-col-head" id={`chars-col-${col.id}`}>
                  <span>{col.name}</span>
                  <span className={`chars-chip ${col.provenance}`} title={collectionTitle(col)}>
                    {PROVENANCE[col.provenance]}
                  </span>
                  <span className="quiet chars-count">
                    {shown.length} character{shown.length === 1 ? "" : "s"}
                  </span>
                </h3>
                <div className="chars-grid" role="radiogroup" aria-labelledby={`chars-col-${col.id}`}>
                  {shown.map(card)}
                </div>
              </section>
            );
          })}

          {!hasPack() && (
            <div className="chars-empty">
              <b>No character collections found</b>
              <p className="quiet">
                Collections live on this Mac, in <code>{PACKS_DIR}</code>, one folder each. Cut your own sprite sheet into one with{" "}
                <code>python3 scripts/import-characters.py "sheet.png" --collection my-crew --licence "…"</code>, then press Reload collections (an imported collection needs a note on its licence). They never go
                into the app or the repo.
              </p>
              <p className="quiet">Everyone keeps the look you picked for them: it comes back as soon as its collection does.</p>
            </div>
          )}
        </>
      )}
    </Dialog>
  );
}
