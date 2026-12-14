// The campus departments a room can be. Every room is still a repo or folder with desks; its
// department decides how it's furnished and floored. Rooms you haven't picked one for take them in
// turn, so a small campus still shows a few different departments.

export type Dept = "performance" | "sound" | "styling" | "lounge";

export interface DeptDef {
  id: Dept;
  name: string;
  /** For tight spots, like the room list. */
  short: string;
  blurb: string;
}

export const DEPTS: DeptDef[] = [
  { id: "performance", name: "Performance Centre", short: "Performance", blurb: "Dance studio: mirror wall, sprung floor, speakers." },
  { id: "sound", name: "Sound Lab", short: "Sound Lab", blurb: "Recording studio: acoustic panels, gear racks, a mic." },
  { id: "styling", name: "The Styling Room", short: "Styling", blurb: "Wardrobe and makeup: dress forms, a lit mirror, a mood board." },
  { id: "lounge", name: "Artist Lounge", short: "Lounge", blurb: "Somewhere soft: plush, a capsule toy machine, polaroids." },
];

export const deptDef = (id: Dept) => DEPTS.find((d) => d.id === id)!;

const isDept = (s: string | undefined): s is Dept => DEPTS.some((d) => d.id === s);

/** Each room's department: the one you picked, or the next in turn by where the room sits. */
export function deptsFor(roomIds: string[], picked: Record<string, string>): Map<string, Dept> {
  const out = new Map<string, Dept>();
  roomIds.forEach((id, i) => {
    const p = picked[id];
    out.set(id, isDept(p) ? p : DEPTS[i % DEPTS.length].id);
  });
  return out;
}
