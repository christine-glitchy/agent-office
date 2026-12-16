import { GameView } from "../api";
import { type Achievement, CITIES, FIRSTS, STOPS, STOP_INFO, TOUR } from "../game/achievements";
import { Dialog } from "./Dialog";
import { EmptyState } from "./EmptyState";
import { OpenAll } from "./OpenAll";
import { DECORATIONS, available } from "../campus/decor";

const day = (ms: number) => new Date(ms).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

function Item({ a, at }: { a: Achievement; at: number | undefined }) {
  const done = at != null;
  return (
    <li className={done ? "book-item earned" : "book-item"}>
      <span className="book-mark" aria-hidden="true">
        {done ? "★" : "☆"}
      </span>
      <span className="book-text">
        <b>{a.name}</b>
        <span className="quiet">{done ? `Earned ${day(at)}` : a.how}</span>
      </span>
      {!done && <span className="sr-only">Not earned yet</span>}
    </li>
  );
}

/** The Agency Book: the Firsts you've earned, and the Concert Tour city by city. */
export function AgencyBook({ game, city, onClose }: { game: GameView; city: string; onClose: () => void }) {
  const firsts = FIRSTS.filter((a) => game.milestones[a.id] != null).length;
  const tour = TOUR.filter((a) => game.milestones[a.id] != null).length;
  return (
    <Dialog
      label="Agency Book"
      ornament="star"
      onClose={onClose}
      head={
        <span className="portrait t-empty" style={{ width: 52, height: 52 }} aria-hidden="true">
          <svg viewBox="0 0 16 16" width="22" height="22">
            <path fill="none" strokeLinejoin="round" d="M3 2.5h8.5a1.5 1.5 0 0 1 1.5 1.5v9.5H4.5A1.5 1.5 0 0 1 3 12V2.5zM3 12a1.5 1.5 0 0 1 1.5-1.5H13" />
          </svg>
        </span>
      }
      title="Agency Book"
      sub={
        <span>
          {firsts} of {FIRSTS.length} Firsts, {tour} of {TOUR.length} on tour.
          {game.mode === "quiet" && " Quiet mode: new ones arrive without a toast."}
        </span>
      }
      footer={
        <>
          <span className="quiet">J opens this book anywhere; so does E at the lobby's trophy cases.</span>
          <span className="spacer" />
          <button className="btn ghost" onClick={onClose} autoFocus>
            Close
          </button>
        </>
      }
    >
      <section className="setting" aria-labelledby="book-firsts">
        <h3 id="book-firsts">Agency Firsts</h3>
        {firsts === 0 && <EmptyState kind="book">No Firsts yet: they arrive as you and your agents work.</EmptyState>}
        <ul className="book-list">
          {FIRSTS.map((a) => (
            <Item key={a.id} a={a} at={game.milestones[a.id]} />
          ))}
        </ul>
      </section>

      <section className="setting" aria-labelledby="book-tour">
        <h3 id="book-tour">Concert Tour</h3>
        <p>Each campus theme is a city. Walk to a stop and press E to perform; play all five in a city to sell it out.</p>
        <div className="tour-wrap">
          <table className="tour-grid">
            <caption className="sr-only">Stops performed in each city</caption>
            <thead>
              <tr>
                <td />
                {STOPS.map((s) => (
                  <th key={s} scope="col">
                    {STOP_INFO[s].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CITIES.map((c) => {
                const done = game.tour[c.id] ?? [];
                return (
                  <tr key={c.id} className={c.id === city ? "here" : undefined}>
                    <th scope="row">
                      {c.name}
                      {c.id === city && <span className="quiet"> · here</span>}
                    </th>
                    {STOPS.map((s) =>
                      done.includes(s) ? (
                        <td key={s} className="played">
                          <span aria-hidden="true">★</span>
                          <span className="sr-only">Performed</span>
                        </td>
                      ) : (
                        <td key={s} className="open">
                          <span aria-hidden="true">·</span>
                          <span className="sr-only">Not yet</span>
                        </td>
                      ),
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ul className="book-list">
          {TOUR.map((a) => (
            <Item key={a.id} a={a} at={game.milestones[a.id]} />
          ))}
        </ul>
      </section>

      <section className="setting" aria-labelledby="book-decor">
        <h3 id="book-decor">Decorations</h3>
        <p>Put them in a spot on the campus: walk up to a plant, a flower box or a fan-corner standee and press E, or open Characters → Places.</p>
        <ul className="book-list">
          {DECORATIONS.map((d) => {
            const have = available(d, game);
            return (
              <li key={d.id} className={have ? "book-item earned" : "book-item"}>
                <span className="book-mark" aria-hidden="true">
                  {have ? "★" : "☆"}
                </span>
                <span className="book-text">
                  <b>{d.name}</b>
                  <span className="quiet">{have ? (d.unlock === "starter" ? "Yours from the start" : "Yours") : `Earn it: ${d.earn ?? "keep playing"}`}</span>
                </span>
                {!have && <span className="sr-only">Not earned yet</span>}
              </li>
            );
          })}
        </ul>
        <OpenAll open={!!game.openAll} />
      </section>
    </Dialog>
  );
}
