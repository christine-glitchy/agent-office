import { useState } from "react";
import { GameMode, Scenery, Setup, api } from "../api";
import { autoHemisphere, systemTimeZone } from "../campus/season";
import { THEMES, themeDef } from "../themes";
import { Dialog } from "./Dialog";
import { OpenAll } from "./OpenAll";

const HOSTS: { id: Setup["preference"]; label: string }[] = [
  { id: "auto", label: "Automatic" },
  { id: "orca", label: "Orca" },
  { id: "cmux", label: "cmux" },
  { id: "builtin", label: "Built-in" },
];

const GAME_MODES: { id: GameMode; label: string; line: string }[] = [
  { id: "on", label: "On", line: "Earn Firsts and play the Concert Tour, with a quiet note when you earn something." },
  { id: "quiet", label: "Quiet", line: "Still earned and kept in the Agency Book (J), but no notes pop up." },
  { id: "off", label: "Off", line: "Nothing is earned and the Book, trophies and tour are hidden. What you've earned is kept." },
];

const WEATHER: { id: Scenery["weather"]; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "gentle", label: "Gentle" },
  { id: "full", label: "Full" },
];

const names = (list: string[]) => (list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

function hostLine(s: Setup): string {
  if (s.host === "builtin") {
    if (s.preference !== "auto") return "Agents run in the office's own terminals, inside IDOLVERSE.";
    return s.orca || s.cmux
      ? "Agents run in the office's own terminals while any are at work there."
      : "Agents run in the office's own terminals, since neither Orca nor cmux is running.";
  }
  const name = s.host === "orca" ? "Orca" : "cmux";
  if (!s.orca && !s.cmux) return "Neither Orca nor cmux is running.";
  if (s.preference === "auto") {
    const other = s.host === "orca" ? (s.cmux ? " cmux is running too." : "") : s.orca ? " Orca is running too." : "";
    return `Showing ${name}, since it's running.${other}`;
  }
  return (s.host === "orca" ? s.orca : s.cmux) ? `Showing ${name}.` : `Showing ${name}, which isn't running right now.`;
}

export function SettingsDialog({
  setup,
  theme,
  scenery,
  gameMode,
  openAll = false,
  onClose,
}: {
  setup: Setup;
  theme: string;
  /** Settings → Seasons and weather (missing from an older backend: the defaults). */
  scenery?: Scenery | null;
  gameMode: GameMode | null;
  /** Everything's been opened ("Open everything", one-way). */
  openAll?: boolean;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const [claudePath, setClaudePath] = useState(setup.claudePath);

  const run = async (f: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await f();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const showCmux = setup.host === "cmux" || setup.cmux;
  const sc: Scenery = { seasonal: true, weather: "gentle", hemisphere: "auto", ...(scenery ?? {}) };
  const setScenery = (next: Partial<Scenery>) => {
    const v = { ...sc, ...next };
    run(() => api.setScenery(v.seasonal, v.weather, v.hemisphere));
  };
  const guessed = autoHemisphere(systemTimeZone()) === "south" ? "Southern" : "Northern";
  const HEMISPHERES: { id: Scenery["hemisphere"]; label: string }[] = [
    { id: "auto", label: `Automatic (${guessed})` },
    { id: "north", label: "Northern" },
    { id: "south", label: "Southern" },
  ];
  const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <Dialog
      label="Settings"
      onClose={onClose}
      head={
        <span className="portrait t-empty" style={{ width: 52, height: 52 }} aria-hidden="true">
          <svg viewBox="0 0 16 16" width="22" height="22">
            <path d="M3 4.5h10M3 8h10M3 11.5h10" />
            <circle cx="6" cy="4.5" r="1.4" />
            <circle cx="10.5" cy="8" r="1.4" />
            <circle cx="5" cy="11.5" r="1.4" />
          </svg>
        </span>
      }
      title="Settings"
      sub={<span>How the campus looks, and how it connects to your terminals.</span>}
    >
      <section className="setting">
        <h3>Theme</h3>
        <div className="theme-picker" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={themeDef(theme).id === t.id}
              className="theme-choice"
              onClick={() => run(() => api.setTheme(t.id))}
              disabled={busy}
            >
              <span className="theme-swatches" aria-hidden="true">
                {t.swatches.map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
              <b>{t.name}</b>
              <span className="quiet">{t.tagline}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="setting" aria-labelledby="scenery-head">
        <h3 id="scenery-head">Seasons and weather</h3>
        <div className="setting-row">
          <span id="scenery-looks">Seasonal looks</span>
          <div className="seg" role="group" aria-labelledby="scenery-looks" aria-describedby="scenery-looks-line">
            {[true, false].map((on) => (
              <button key={String(on)} aria-pressed={sc.seasonal === on} onClick={() => setScenery({ seasonal: on })} disabled={busy}>
                {on ? "On" : "Off"}
              </button>
            ))}
          </div>
        </div>
        <p className="quiet" id="scenery-looks-line">
          The campus dresses for the time of year (blossom in spring, warm leaves in autumn, snow in winter) and for events like the Year-End Awards.
        </p>
        <div className="setting-row">
          <span id="scenery-weather">Weather</span>
          <div className="seg" role="group" aria-labelledby="scenery-weather" aria-describedby="scenery-weather-line">
            {WEATHER.map((w) => (
              <button key={w.id} aria-pressed={sc.weather === w.id} onClick={() => setScenery({ weather: w.id })} disabled={busy}>
                {w.label}
              </button>
            ))}
          </div>
        </div>
        <p className="quiet" id="scenery-weather-line">
          Made up on this Mac, one kind a day, outdoors only; Gentle is a light sprinkle, Full a little more. It never uses the internet.
        </p>
        {(sc.seasonal || sc.weather !== "off") && (
          <>
            <div className="setting-row">
              <span id="scenery-hemi">Seasons follow</span>
              <div className="seg" role="group" aria-labelledby="scenery-hemi" aria-describedby="scenery-hemi-line">
                {HEMISPHERES.map((h) => (
                  <button key={h.id} aria-pressed={sc.hemisphere === h.id} onClick={() => setScenery({ hemisphere: h.id })} disabled={busy}>
                    {h.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="quiet" id="scenery-hemi-line">
              Winter starts in December in the north, in June in the south. Automatic goes by your Mac's time zone.
            </p>
          </>
        )}
        {calm && sc.weather !== "off" && <p className="quiet">Reduce Motion is on, so the weather holds still: a few flakes or petals, nothing falling.</p>}
        {themeDef(theme).id === "summer" && <p className="quiet">Summer's dream house stays sunny all year.</p>}
      </section>

      {gameMode && (
        <section className="setting">
          <h3>Agency game</h3>
          <div className="seg" role="group" aria-label="Agency game" aria-describedby="game-mode-line">
            {GAME_MODES.map((m) => (
              <button key={m.id} aria-pressed={gameMode === m.id} onClick={() => run(() => api.setGameMode(m.id))} disabled={busy}>
                {m.label}
              </button>
            ))}
          </div>
          <p className="quiet" id="game-mode-line">
            {GAME_MODES.find((m) => m.id === gameMode)?.line}
          </p>
          <OpenAll open={openAll} />
        </section>
      )}

      <section className="setting">
        <h3>Terminal app</h3>
        <div className="seg" role="group" aria-label="Terminal app">
          {HOSTS.map((h) => (
            <button
              key={h.id}
              aria-pressed={setup.preference === h.id}
              onClick={() => run(() => api.setHost(h.id))}
              disabled={busy}
            >
              {h.label}
            </button>
          ))}
        </div>
        <p className="quiet">{hostLine(setup)}</p>
        {setup.elsewhere.length > 0 && (
          <p className="warn">
            {names(setup.elsewhere)} {setup.elsewhere.length === 1 ? "is" : "are"} still running in the office's own terminals, out of
            sight here. Switch to Built-in to see them; quitting stops them.
          </p>
        )}
      </section>

      {(setup.host === "builtin" || setup.preference === "builtin") && (
        <section className="setting">
          <h3>Claude Code</h3>
          {setup.claude ? (
            <p className="quiet">Found. Agents run in it on your own Claude plan.</p>
          ) : (
            <p className="warn">Couldn't find Claude Code. Install it from claude.com/claude-code, or give its path here.</p>
          )}
          <form
            className="password-row"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => api.setClaudePath(claudePath));
            }}
          >
            <input
              value={claudePath}
              placeholder="Found on your login PATH. Paste a path to use another."
              onChange={(e) => setClaudePath(e.target.value)}
              aria-label="Where Claude Code is"
              spellCheck={false}
            />
            <button className="btn ghost" type="submit" disabled={busy || claudePath === setup.claudePath}>
              Save
            </button>
          </form>
          <div className="handoff-row">
            <span className="quiet">Signed out, or switching plans? Claude Code's own sign-in opens in a terminal.</span>
            <button className="btn ghost" onClick={() => run(api.claudeSignIn)} disabled={busy || !setup.claude}>
              Sign in
            </button>
          </div>
        </section>
      )}

      <section className="setting">
        <h3>Usage from all sessions</h3>
        <p>
          The usage bar shows how much of your current Claude session you've used and when it resets. Claude Code reports
          that only through its status line, so the bar fills in once one of your agents is working here. Turn this on to
          see it from every Claude Code session you run: it adds a marked status line to <code>~/.claude/settings.json</code>{" "}
          that saves the numbers to <code>~/.agent-office</code> on this Mac, then shows your own status line, if you have
          one, as before. The file is backed up first, and turning this off puts it back as it was.
        </p>
        <div className="handoff-row">
          <span className="quiet">
            {setup.usageEverywhere
              ? "On. Sessions report after their next reply; ones already running pick it up when they next refresh."
              : "Off. Usage comes from the office's own agents only."}
          </span>
          {setup.usageEverywhere ? (
            <button className="btn ghost" onClick={() => run(() => api.setUsageEverywhere(false))} disabled={busy}>
              Turn off
            </button>
          ) : (
            <button className="btn primary" onClick={() => run(() => api.setUsageEverywhere(true))} disabled={busy}>
              Turn on
            </button>
          )}
        </div>
      </section>

      <section className="setting">
        <h3>Status hook</h3>
        <p>
          Lets the office follow Claude Code directly instead of relying on {setup.host === "orca" ? "Orca's" : "the terminal app's"} status. It
          adds an entry to <code>~/.claude/settings.json</code> that saves each session's latest step to{" "}
          <code>~/.agent-office</code> on this Mac. Your other hooks stay as they are, and the file is backed up first.
        </p>
        {setup.host === "cmux" && !setup.hooks && <p className="warn">cmux needs this to show your agents.</p>}
        {setup.host === "builtin" && <p className="quiet">The office's own terminals don't need it: they get the hook for their sessions only.</p>}
        <div className="handoff-row">
          <span className="quiet">
            {setup.hooks
              ? "Installed. Sessions started from now on report in; restart running ones to include them."
              : "Not installed."}
          </span>
          {setup.hooks ? (
            <button className="btn ghost" onClick={() => run(api.uninstallHooks)} disabled={busy}>
              Remove
            </button>
          ) : (
            <button className="btn primary" onClick={() => run(api.installHooks)} disabled={busy}>
              Install
            </button>
          )}
        </div>
      </section>

      {showCmux && (
        <section className="setting">
          <h3>cmux access</h3>
          {setup.cmuxAccess ? (
            <p>
              cmux only takes commands from its own terminals. To let the office start agents and message them, open cmux
              Settings and set Socket Control Mode to the automation option, or to password mode and paste the password
              here.
            </p>
          ) : (
            <p className="quiet">{setup.cmux ? "Connected. The office can start agents in cmux and message them." : "cmux isn't running."}</p>
          )}
          <form
            className="password-row"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                await api.setCmuxPassword(password);
                setPassword("");
                setSaved(true);
              });
            }}
          >
            <input
              type="password"
              value={password}
              placeholder={setup.cmuxPassword ? "Password saved. Type a new one to replace it" : "cmux socket password"}
              onChange={(e) => {
                setPassword(e.target.value);
                setSaved(false);
              }}
              aria-label="cmux socket password"
            />
            <button className="btn ghost" type="submit" disabled={busy || (!password && !setup.cmuxPassword)}>
              {password || !setup.cmuxPassword ? "Save" : "Clear"}
            </button>
          </form>
          {saved && <p className="quiet">Saved.</p>}
        </section>
      )}

      {error && <p className="error">{error}</p>}
    </Dialog>
  );
}
