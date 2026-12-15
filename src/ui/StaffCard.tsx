import { Agent, Room } from "../api";
import { portraitFor } from "../characters/looks";
import { staffAtDesks, staffDef, staffWho } from "../game/staff";
import { Dialog } from "./Dialog";

/** One of the agency staff: who they are, what they own, and who they're helping right now. */
export function StaffCard({ id, agents, rooms, onGo, onLook, onClose }: { id: string; agents: Agent[]; rooms: Room[]; onGo: (agentId: string) => void; onLook: () => void; onClose: () => void }) {
  const s = staffDef(id);
  if (!s) return null;
  // As the campus places them: only agents at a desk in a room that's shown.
  const helping = staffAtDesks(agents.filter((a) => rooms.some((r) => r.id === a.roomId))).get(s.id);
  return (
    <Dialog
      label={s.role}
      onClose={onClose}
      head={
        <span className="portrait" style={{ width: 52, height: 52 }}>
          <img src={portraitFor(staffWho(s.id))} alt="" width={52} height={52} />
        </span>
      }
      title={s.role}
      sub={<span>Agency staff</span>}
      footer={
        <>
          <button className="btn ghost" onClick={onLook}>
            Change look
          </button>
          <span className="spacer" />
          {helping && (
            <button className="btn ghost" onClick={() => onGo(helping.agentId)}>
              Go to {helping.agentName}
            </button>
          )}
          <button className="btn ghost" onClick={onClose} autoFocus>
            Close
          </button>
        </>
      }
    >
      <p className="topic">{s.owns}</p>
      <p className="quiet">{helping ? `Helping ${helping.agentName} now.` : "Not helping anyone right now."}</p>
    </Dialog>
  );
}
