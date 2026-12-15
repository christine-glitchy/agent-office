import { useMemo, useState } from "react";
import { Snapshot, api } from "../api";
import { portraitURL } from "../office/art";
import { CHARACTERS, COLLECTION, DRAWN, hasPack, spriteFull } from "../characters/registry";
import { characterOf, portraitFor } from "../characters/looks";
import { themeDef } from "../themes";
import { STAFF, staffKey, staffWho } from "../game/staff";
import { Dialog } from "./Dialog";

type Person = { key: string; label: string; who: { name: string; role: string } | "you"; staff?: boolean };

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

/** The character gallery: pick someone, then pick who they look like. */
export function CharacterGallery({ snap, who, onClose }: { snap: Snapshot; who?: string; onClose: () => void }) {
  const list = useMemo(() => people(snap), [snap]);
  const [sel, setSel] = useState(who && list.some((p) => p.key === who) ? who : "@you");
  const [error, setError] = useState<string | null>(null);
  const person = list.find((p) => p.key === sel) ?? list[0];
  const wearing = characterOf(person.who)?.id ?? DRAWN;
  // Who's wearing each character, to show on its card.
  const wornBy = new Map<string, string[]>();
  for (const p of list) {
    const id = characterOf(p.who)?.id;
    if (id) wornBy.set(id, [...(wornBy.get(id) ?? []), p.label]);
  }
  const dogs = themeDef(snap.theme).figures === "dogs";

  const dress = async (id: string) => {
    setError(null);
    try {
      await api.setLook(person.key, id);
    } catch (e) {
      setError(String(e));
    }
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
      sub={
        hasPack()
          ? `${COLLECTION}: ${CHARACTERS.length} characters. Pick someone, then who they look like.`
          : "Everyone is drawn from their name. Add a character pack to dress them as your own characters."
      }
    >
      {dogs && <p className="quiet chars-note">In SUMMER everyone is a golden retriever. The looks you pick here show in the other themes.</p>}
      {error && <p className="warn">{error}</p>}

      <div className="chars-people" role="radiogroup" aria-label="Who to dress">
        {list
          .filter((p) => !p.staff)
          .map((p) => (
            <button key={p.key} role="radio" aria-checked={p.key === sel} className="chars-person" onClick={() => setSel(p.key)}>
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
            <button key={p.key} role="radio" aria-checked={p.key === sel} className="chars-person" onClick={() => setSel(p.key)}>
              <img src={portraitFor(p.who)} alt="" width={28} height={28} />
              <span>{p.label}</span>
            </button>
          ))}
      </div>

      <div className="chars-grid" role="radiogroup" aria-label={`What ${person.label} looks like`}>
        <button className="chars-card" role="radio" aria-checked={wearing === DRAWN} onClick={() => dress(DRAWN)}>
          <span className="chars-figure drawn">
            <img src={portraitURL(person.who === "you" ? { name: "you", role: "you" } : person.who)} alt="" />
          </span>
          <b>Drawn</b>
          <span className="quiet">The office's own look, from their name</span>
        </button>
        {hasPack() &&
          CHARACTERS.map((c) => (
            <button key={c.id} className="chars-card" role="radio" aria-checked={wearing === c.id} onClick={() => dress(c.id)}>
              <span className="chars-figure">
                <img src={spriteFull(c) ?? ""} alt="" />
              </span>
              <b>{c.name}</b>
              <span className="quiet">{wornBy.get(c.id)?.join(", ") ?? " "}</span>
            </button>
          ))}
      </div>

      {!hasPack() && (
        <p className="quiet chars-note">
          To add characters, cut your sprite sheet into a pack: <code>python3 scripts/import-characters.py "sheet.png"</code>, then
          rebuild. The pack stays on this Mac.
        </p>
      )}
    </Dialog>
  );
}
