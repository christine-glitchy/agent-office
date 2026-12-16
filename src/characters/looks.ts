// Who looks like which character. Looks are saved by agent name (so they last through /clear,
// resume and restarts), "@you" for you and "@cos" for the chief of staff. Anyone without one is
// handed a character nobody else is wearing, from a collection that hands its characters out
// (`autoAssign`), and keeps it. A saved look whose character can't be found (its collection isn't
// there) shows them drawn and is never replaced, so it comes back with the collection.

import { type Frames, YOU, currentTheme, figureFrames, lookForAgent, portraitURL } from "../office/art";
import { themeDef } from "../themes";
import { DRAWN, autoAssignIds, canonical, character, charactersGeneration, hasPack, spriteFrames, spritePortrait } from "./registry";

export type Who = { name: string; role: string } | "you";

/** The key a person's look is saved under. */
export const lookKey = (who: Who) => (who === "you" ? "@you" : who.role === "cos" ? "@cos" : who.name);

let looks: Record<string, string> = {};
let looksGeneration = -1;

/** The saved looks, from the snapshot. Set before anything draws, like the theme. */
export function setLooks(l: Record<string, string>) {
  if (l !== looks || looksGeneration !== charactersGeneration()) wears.clear();
  looks = l;
  looksGeneration = charactersGeneration();
}

/** What each helper wears, worked out once per snapshot (and theme) rather than every frame. */
const wears = new Map<string, ReturnType<typeof character>>();

const dogs = () => {
  const t = currentTheme();
  return t !== null && themeDef(t).figures === "dogs";
};

/** The character someone wears, or undefined for the look drawn from their name. Summer's dream
 * house is all golden retrievers, whoever you've dressed as what. */
export function characterOf(who: Who) {
  if (dogs() || !hasPack()) return undefined;
  const id = looks[lookKey(who)];
  return id === DRAWN ? undefined : character(id);
}

/** A key that changes whenever what someone should look like does. */
export const lookId = (who: Who) => `${currentTheme()}:${charactersGeneration()}:${characterOf(who)?.id ?? DRAWN}`;

/** Everything the office needs to draw someone. */
export function framesFor(who: Who): Frames {
  const c = characterOf(who);
  const sprite = c && spriteFrames(c);
  if (sprite) return sprite;
  return figureFrames(who === "you" ? YOU() : lookForAgent(who));
}

/** Their head and shoulders, for the UI. */
export function portraitFor(who: Who): string {
  const c = characterOf(who);
  return (c && spritePortrait(c)) || portraitURL(who === "you" ? { name: "you", role: "you" } : who);
}

/** A stable 32-bit FNV-1a hash of a string. */
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Characters for everyone in `keys` who hasn't got one: each gets the one their name points to,
 * or the next nobody's wearing. Once everyone's dressed, characters are shared. */
export function handOut(keys: string[], saved: Record<string, string>, ids: string[] = autoAssignIds()): Record<string, string> {
  const out: Record<string, string> = {};
  if (!ids.length) return out;
  // `crew:s01` and `s01` are one character.
  const worn = new Set(Object.values(saved).map(canonical));
  for (const key of [...keys].sort()) {
    if (saved[key] || out[key]) continue;
    const start = hash(key) % ids.length;
    let pick = ids[start];
    for (let k = 0; k < ids.length; k++) {
      const id = ids[(start + k) % ids.length];
      if (!worn.has(id)) {
        pick = id;
        break;
      }
    }
    worn.add(pick);
    out[key] = pick;
  }
  return out;
}

/**
 * The character a helper wears: not saved, but the same every time for the same agent and helper
 * slot. Starting from where the pair's name points, the first character nobody is wearing; once
 * every character is worn, the one it points to.
 */
export function helperCharacter(agent: string, index: number, saved: Record<string, string>, ids: string[] = autoAssignIds()): string | undefined {
  if (!ids.length) return undefined;
  const worn = new Set(Object.values(saved).map(canonical));
  // The agent's earlier helpers' picks are taken too, so two helpers at one desk don't look alike.
  const taken = new Set<string>();
  for (let j = 0; j < index; j++) {
    const t = helperCharacter(agent, j, saved, ids);
    if (t) taken.add(t);
  }
  const start = hash(`${agent}#helper${index}`) % ids.length;
  let unworn: string | undefined;
  for (let k = 0; k < ids.length; k++) {
    const id = ids[(start + k) % ids.length];
    if (worn.has(id)) continue;
    if (!taken.has(id)) return id;
    unworn ??= id;
  }
  return unworn ?? ids[start];
}

/** The pack character a helper who isn't one of the staff wears now, if any. */
function helperWears(agent: string, index: number) {
  if (dogs() || !hasPack()) return undefined;
  const k = `${currentTheme()}:${charactersGeneration()}:${agent}#${index}`;
  if (!wears.has(k)) wears.set(k, character(helperCharacter(agent, index, looks)));
  return wears.get(k);
}

/** A key that changes whenever what a helper should look like does. */
export const helperLookId = (agent: string, index: number) => `${currentTheme()}:${charactersGeneration()}:${helperWears(agent, index)?.id ?? DRAWN}`;

/** Frames for a helper who isn't one of the staff: an unworn pack character (`sprite`), or the drawn
 * figure (with no pack, and in Summer's dream house). */
export function helperFrames(agent: string, index: number): { frames: Frames; sprite: boolean } {
  const c = helperWears(agent, index);
  const sprite = c && spriteFrames(c);
  if (sprite) return { frames: sprite, sprite: true };
  return { frames: figureFrames(lookForAgent({ name: `${agent} helper ${index}`, role: "worker" })), sprite: false };
}
