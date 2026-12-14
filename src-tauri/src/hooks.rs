//! Agent Office's own Claude Code hook, so it can see what agents are doing without relying on
//! the terminal app's status feed.
//!
//! Each event overwrites one small file per Claude process in ~/.agent-office/sessions, named by
//! the process id, so a session keeps its file across /clear and the folder never grows past
//! one file per running session. Only sessions inside Orca, cmux or the office's own terminals
//! are recorded. The hook is plain sh, always exits 0, and is marked so it can be found and
//! removed again. The office's own terminals get it with `--settings`, so for them nothing is
//! installed.

use crate::status::PaneStatus;
use anyhow::{anyhow, Result};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::time::SystemTime;

const MARK: &str = "agent-office-hook";
const EVENTS: [&str; 9] = [
    "SessionStart",
    "SessionEnd",
    "UserPromptSubmit",
    "PreToolUse",
    "PostToolUse",
    "PostToolUseFailure",
    "PermissionRequest",
    "Stop",
    "StopFailure",
];

/// $PPID is the Claude process that ran the hook. Files are private to you (umask 077), and
/// the file's own modified time says when the event happened.
const COMMAND: &str = concat!(
    ": agent-office-hook; ",
    r#"[ -n "${CMUX_SURFACE_ID:-}${ORCA_TERMINAL_HANDLE:-}${AGENT_OFFICE_TERMINAL:-}" ] || exit 0; "#,
    r#"umask 077; d="$HOME/.agent-office/sessions"; [ -d "$d" ] || mkdir -p "$d" || exit 0; p=$(cat); "#,
    r#"printf '{"pid":%s,"surface":"%s","workspace":"%s","orca":"%s","pty":"%s","event":%s}\n' "$PPID" "${CMUX_SURFACE_ID:-}" "${CMUX_WORKSPACE_ID:-}" "${ORCA_TERMINAL_HANDLE:-}" "${AGENT_OFFICE_TERMINAL:-}" "${p:-null}" > "$d/$PPID.$$" && mv -f "$d/$PPID.$$" "$d/$PPID.json"; "#,
    "exit 0"
);

fn settings_path() -> PathBuf {
    dirs::home_dir().unwrap_or_default().join(".claude/settings.json")
}

pub fn sessions_dir() -> PathBuf {
    dirs::home_dir().unwrap_or_default().join(".agent-office/sessions")
}

/// Where the office's own terminals leave Claude's latest status-line data, for plan usage.
pub fn usage_path() -> PathBuf {
    dirs::home_dir().unwrap_or_default().join(".agent-office/usage.json")
}

/// Saves the status-line data (plan usage among it) where the office reads it. Marked, so it can be
/// found again in ~/.claude/settings.json.
macro_rules! save_usage {
    () => {
        concat!(
            ": agent-office-status; p=$(cat); ",
            r#"umask 077; d="$HOME/.agent-office"; [ -d "$d" ] || mkdir -p "$d"; printf '%s' "$p" > "$d/usage.$$" && mv -f "$d/usage.$$" "$d/usage.json"; "#,
        )
    };
}

/// Saves the status-line data for the office, then shows your own status line as usual.
const STATUS_LINE: &str = concat!(
    save_usage!(),
    r#"[ -n "${AGENT_OFFICE_STATUSLINE:-}" ] && printf '%s' "$p" | sh -c "$AGENT_OFFICE_STATUSLINE"; "#,
    "exit 0"
);

/// Your status line as it was before the office's went in, so it can be put back exactly.
fn status_line_before_path() -> PathBuf {
    dirs::home_dir().unwrap_or_default().join(".agent-office/statusline-before.json")
}

/// The status line for every Claude Code session, when you turn on usage from all of them: it saves
/// the usage, then runs your own status line, if you had one, so your terminal looks the same.
fn usage_line(theirs: Option<&str>) -> String {
    let mut c = save_usage!().to_string();
    if let Some(t) = theirs.filter(|t| !t.trim().is_empty()) {
        // Quoted for sh: inside single quotes, a quote is written as '\''.
        c.push_str(&format!("printf '%s' \"$p\" | sh -c '{}'; ", t.replace('\'', r"'\''")));
    }
    c + "exit 0"
}

fn is_ours(v: &Value) -> bool {
    v["statusLine"]["command"].as_str().is_some_and(|c| c.contains("agent-office-status"))
}

/// Whether every Claude Code session saves its usage for the office.
pub fn usage_everywhere() -> bool {
    read_settings().is_ok_and(|v| is_ours(&v))
}

/// Puts the office's status line in, and returns the one it replaced (null if there wasn't one).
fn add_usage(v: &mut Value) -> Result<Value> {
    if !v.is_object() {
        return Err(anyhow!("~/.claude/settings.json isn't a JSON object, so it was left alone"));
    }
    let before = v["statusLine"].clone();
    let theirs = before["command"].as_str();
    let mut line = json!({ "type": "command", "command": usage_line(theirs) });
    if let Some(p) = before["padding"].as_i64() {
        line["padding"] = json!(p);
    }
    v["statusLine"] = line;
    Ok(before)
}

/// Takes the office's status line out again, putting back `before` exactly as it was.
fn remove_usage(v: &mut Value, before: &Value) {
    if !is_ours(v) {
        return;
    }
    match v.as_object_mut() {
        Some(o) if before.is_null() => {
            o.remove("statusLine");
        }
        Some(o) => {
            o.insert("statusLine".into(), before.clone());
        }
        None => {}
    }
}

/// Turns on usage from every Claude Code session. Backs up settings.json once, and keeps your own
/// status line to put back.
pub fn install_usage() -> Result<()> {
    let mut v = read_settings()?;
    if is_ours(&v) {
        return Ok(());
    }
    let path = settings_path();
    let backup = path.with_extension("json.before-agent-office");
    if path.exists() && !backup.exists() {
        std::fs::copy(&path, &backup)?;
    }
    let before = add_usage(&mut v)?;
    let keep = status_line_before_path();
    std::fs::create_dir_all(keep.parent().unwrap())?;
    std::fs::write(&keep, serde_json::to_string(&before)?)?;
    write_settings(&v)
}

/// Turns it off: your own status line goes back exactly as it was, or none if you had none.
pub fn uninstall_usage() -> Result<()> {
    let mut v = read_settings()?;
    let keep = status_line_before_path();
    let before: Value = std::fs::read_to_string(&keep).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null);
    remove_usage(&mut v, &before);
    write_settings(&v)?;
    std::fs::remove_file(keep).ok();
    Ok(())
}

/// Settings for a session in the office's own terminals, passed with `--settings`: our hook on
/// every event (Claude adds it to your own hooks) and the status line that reports usage.
pub fn session_settings() -> String {
    let mut v = json!({ "statusLine": { "type": "command", "command": STATUS_LINE, "padding": 0 } });
    if let Some(theirs) = read_settings().ok().and_then(|s| s["statusLine"]["padding"].as_i64()) {
        v["statusLine"]["padding"] = json!(theirs);
    }
    add_hooks(&mut v).ok();
    v.to_string()
}

/// Your own status-line command, so it still shows in the office's terminals.
pub fn your_status_line() -> Option<String> {
    let v = read_settings().ok()?;
    // With usage on everywhere, yours is the one kept aside to put back.
    let line = if is_ours(&v) {
        serde_json::from_str::<Value>(&std::fs::read_to_string(status_line_before_path()).ok()?).ok()?
    } else {
        v["statusLine"].clone()
    };
    line["command"].as_str().filter(|c| !c.trim().is_empty() && !c.contains("agent-office-status")).map(str::to_string)
}

fn read_settings() -> Result<Value> {
    match std::fs::read_to_string(settings_path()) {
        Ok(s) => serde_json::from_str(&s)
            .map_err(|e| anyhow!("~/.claude/settings.json isn't valid JSON ({e}), so it was left alone")),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(json!({})),
        Err(e) => Err(e.into()),
    }
}

fn write_settings(v: &Value) -> Result<()> {
    let path = settings_path();
    std::fs::create_dir_all(path.parent().unwrap())?;
    let tmp = path.with_extension("json.agent-office-tmp");
    std::fs::write(&tmp, serde_json::to_string_pretty(v)? + "\n")?;
    std::fs::rename(tmp, path)?;
    Ok(())
}

fn has_ours(groups: &Value) -> bool {
    groups.as_array().is_some_and(|gs| {
        gs.iter().any(|g| g["hooks"].as_array().is_some_and(|hs| hs.iter().any(|h| h["command"].as_str().is_some_and(|c| c.contains(MARK)))))
    })
}

pub fn installed() -> bool {
    read_settings().is_ok_and(|v| EVENTS.iter().all(|ev| has_ours(&v["hooks"][ev])))
}

/// Adds our hook to each event, after whatever hooks are already there. Keeps a one-time backup.
pub fn install() -> Result<()> {
    let mut v = read_settings()?;
    let path = settings_path();
    let backup = path.with_extension("json.before-agent-office");
    if path.exists() && !backup.exists() {
        std::fs::copy(&path, &backup)?;
    }
    add_hooks(&mut v)?;
    write_settings(&v)
}

/// Takes our hook back out, leaving everyone else's exactly as they were.
pub fn uninstall() -> Result<()> {
    let mut v = read_settings()?;
    remove_hooks(&mut v);
    write_settings(&v)
}

fn add_hooks(v: &mut Value) -> Result<()> {
    if !v.is_object() {
        return Err(anyhow!("~/.claude/settings.json isn't a JSON object, so it was left alone"));
    }
    if !v["hooks"].is_object() {
        v["hooks"] = json!({});
    }
    for ev in EVENTS {
        if has_ours(&v["hooks"][ev]) {
            continue;
        }
        let mut list = v["hooks"][ev].as_array().cloned().unwrap_or_default();
        list.push(json!({ "hooks": [{ "type": "command", "command": COMMAND, "timeout": 5 }] }));
        v["hooks"][ev] = Value::Array(list);
    }
    Ok(())
}

fn remove_hooks(v: &mut Value) {
    let Some(hooks) = v["hooks"].as_object_mut() else { return };
    for ev in EVENTS {
        let Some(groups) = hooks.get_mut(ev).and_then(Value::as_array_mut) else { continue };
        for g in groups.iter_mut() {
            if let Some(hs) = g["hooks"].as_array_mut() {
                hs.retain(|h| !h["command"].as_str().is_some_and(|c| c.contains(MARK)));
            }
        }
        groups.retain(|g| g["hooks"].as_array().is_none_or(|hs| !hs.is_empty()));
        if groups.is_empty() {
            hooks.remove(ev);
        }
    }
}

/// The latest thing one Claude process did, as our hook recorded it.
#[derive(Clone, Debug, Default)]
pub struct Session {
    pub session_id: String,
    pub cwd: String,
    pub transcript: Option<String>,
    pub event: String,
    pub reason: Option<String>,
    pub tool: Option<String>,
    pub tool_input: Option<String>,
    pub prompt: Option<String>,
    pub last_message: Option<String>,
    /// cmux's id for the terminal, when the session runs in cmux.
    pub surface: Option<String>,
    pub workspace: Option<String>,
    /// Orca's terminal handle, when the session runs in Orca.
    pub orca: Option<String>,
    /// The office's own terminal, when the session runs in one.
    pub pty: Option<String>,
    pub at_ms: i64,
}

impl Session {
    fn parse(v: &Value, at_ms: i64) -> Option<Session> {
        let e = &v["event"];
        let s = |x: &Value| x.as_str().filter(|s| !s.is_empty()).map(str::to_string);
        let input = &e["tool_input"];
        Some(Session {
            session_id: s(&e["session_id"])?,
            cwd: s(&e["cwd"]).unwrap_or_default(),
            transcript: s(&e["transcript_path"]),
            event: s(&e["hook_event_name"]).unwrap_or_default(),
            reason: s(&e["reason"]),
            tool: s(&e["tool_name"]),
            tool_input: ["file_path", "command", "description", "pattern", "url", "query", "skill"]
                .iter()
                .find_map(|k| s(&input[*k])),
            prompt: s(&e["prompt"]),
            last_message: s(&e["last_assistant_message"]),
            surface: s(&v["surface"]),
            workspace: s(&v["workspace"]),
            orca: s(&v["orca"]),
            pty: s(&v["pty"]).filter(|p| p.starts_with(crate::pty::PREFIX)),
            at_ms,
        })
    }

    pub fn ended(&self) -> bool {
        self.event == "SessionEnd" && self.reason.as_deref() != Some("clear")
    }

    /// In the same shape as Orca's status feed, so the rest of the office reads both alike.
    pub fn status(&self) -> PaneStatus {
        let state = match self.event.as_str() {
            "UserPromptSubmit" | "PreToolUse" | "PostToolUse" | "PostToolUseFailure" => "working",
            "PermissionRequest" => "waiting",
            "Stop" | "StopFailure" => "done",
            _ => "idle",
        };
        let tool_event = matches!(self.event.as_str(), "PreToolUse" | "PostToolUse" | "PermissionRequest");
        PaneStatus {
            state: state.into(),
            prompt: self.prompt.clone(),
            last_message: if self.event == "StopFailure" {
                Some("Claude stopped because of an error. Open the terminal to see what went wrong.".into())
            } else {
                self.last_message.clone()
            },
            tool_name: self.tool.clone().filter(|_| tool_event),
            tool_input: self.tool_input.clone().filter(|_| tool_event),
            transcript_path: self.transcript.clone(),
            updated_at: self.at_ms,
        }
    }
}

fn alive(pid: i32) -> bool {
    // Signal 0 only checks the process exists; EPERM means it exists but isn't ours.
    pid > 1 && (unsafe { libc::kill(pid, 0) } == 0 || std::io::Error::last_os_error().raw_os_error() == Some(libc::EPERM))
}

/// Our hook's files, re-read only when they change.
#[derive(Default)]
pub struct HookCache {
    files: HashMap<PathBuf, (SystemTime, Option<Session>)>,
}

impl HookCache {
    pub fn refresh(&mut self) {
        let Ok(dir) = std::fs::read_dir(sessions_dir()) else {
            self.files.clear();
            return;
        };
        let mut seen = vec![];
        for entry in dir.flatten() {
            let path = entry.path();
            if path.extension().is_none_or(|e| e != "json") {
                continue;
            }
            let pid: i32 = path.file_stem().and_then(|s| s.to_str()).and_then(|s| s.parse().ok()).unwrap_or(0);
            if !alive(pid) {
                let _ = std::fs::remove_file(&path);
                continue;
            }
            let Ok(mtime) = entry.metadata().and_then(|m| m.modified()) else { continue };
            seen.push(path.clone());
            if self.files.get(&path).is_some_and(|(m, _)| *m == mtime) {
                continue;
            }
            let at_ms = mtime.duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0);
            let session = std::fs::read_to_string(&path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Value>(&raw).ok())
                .and_then(|v| Session::parse(&v, at_ms));
            self.files.insert(path, (mtime, session));
        }
        self.files.retain(|p, _| seen.contains(p));
    }

    pub fn sessions(&self) -> impl Iterator<Item = &Session> {
        self.files.values().filter_map(|(_, s)| s.as_ref())
    }

    /// Whether a session we started has drawn its prompt yet.
    pub fn started(&self, session_id: &str) -> bool {
        self.sessions().any(|s| s.session_id == session_id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn run_hook(home: &std::path::Path, env: &[(&str, &str)], payload: &str) {
        let mut cmd = std::process::Command::new("sh");
        cmd.arg("-c").arg(COMMAND).env("HOME", home).env_remove("CMUX_SURFACE_ID").env_remove("ORCA_TERMINAL_HANDLE").env_remove("AGENT_OFFICE_TERMINAL");
        for (k, v) in env {
            cmd.env(k, v);
        }
        let mut child = cmd.stdin(std::process::Stdio::piped()).spawn().unwrap();
        child.stdin.take().unwrap().write_all(payload.as_bytes()).unwrap();
        assert!(child.wait().unwrap().success());
    }

    #[test]
    fn the_hook_keeps_one_file_per_claude_process() {
        let home = std::env::temp_dir().join(format!("ao-hook-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&home).unwrap();
        let stop = r#"{"session_id":"abc-123","cwd":"/tmp/x","hook_event_name":"Stop","last_assistant_message":"All done"}"#;
        run_hook(&home, &[], stop);
        let dir = home.join(".agent-office/sessions");
        assert!(!dir.exists(), "sessions outside Orca, cmux and the office aren't recorded");

        run_hook(&home, &[("CMUX_SURFACE_ID", "surf-1")], r#"{"session_id":"abc-123","hook_event_name":"UserPromptSubmit","prompt":"Fix it"}"#);
        run_hook(&home, &[("CMUX_SURFACE_ID", "surf-1")], stop);
        let files: Vec<_> = std::fs::read_dir(&dir).unwrap().flatten().collect();
        assert_eq!(files.len(), 1);
        let v: Value = serde_json::from_str(&std::fs::read_to_string(files[0].path()).unwrap()).unwrap();
        let s = Session::parse(&v, 0).unwrap();
        assert_eq!(s.surface.as_deref(), Some("surf-1"));
        assert_eq!(files[0].file_name().to_str().unwrap(), format!("{}.json", std::process::id()));
        let st = s.status();
        assert_eq!((st.state.as_str(), st.last_message.as_deref()), ("done", Some("All done")));
        std::fs::remove_dir_all(&home).ok();
    }

    #[test]
    fn usage_everywhere_goes_in_and_out_leaving_settings_exactly_as_they_were() {
        for original in [
            json!({ "model": "opus" }),
            json!({ "model": "opus", "statusLine": { "type": "command", "command": "echo 'mine'", "padding": 2 } }),
        ] {
            let mut v = original.clone();
            let before = add_usage(&mut v).unwrap();
            assert!(is_ours(&v));
            assert_eq!(v["model"], "opus", "everything else is left alone");
            if let Some(p) = original["statusLine"]["padding"].as_i64() {
                assert_eq!(v["statusLine"]["padding"], p, "your padding is kept");
            }
            remove_usage(&mut v, &before);
            assert_eq!(v, original);
        }
    }

    #[test]
    fn the_usage_line_saves_usage_and_still_shows_your_status_line() {
        let home = std::env::temp_dir().join(format!("ao-usage-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&home).unwrap();
        let payload = r#"{"rate_limits":{"five_hour":{"used_percentage":47,"resets_at":1700000000}}}"#;
        let run = |line: String| {
            let mut child = std::process::Command::new("sh")
                .arg("-c")
                .arg(line)
                .env("HOME", &home)
                .stdin(std::process::Stdio::piped())
                .stdout(std::process::Stdio::piped())
                .spawn()
                .unwrap();
            child.stdin.take().unwrap().write_all(payload.as_bytes()).unwrap();
            let out = child.wait_with_output().unwrap();
            assert!(out.status.success());
            String::from_utf8(out.stdout).unwrap()
        };
        // Yours runs after, with a quote in it to show the quoting holds.
        assert_eq!(run(usage_line(Some("printf \"it's mine\""))), "it's mine");
        let saved: Value = serde_json::from_str(&std::fs::read_to_string(home.join(".agent-office/usage.json")).unwrap()).unwrap();
        let l = crate::usage::from_status_line(&saved, 0).unwrap().limits.unwrap();
        assert_eq!(l.session.unwrap().used, 47.0);
        assert_eq!(run(usage_line(None)), "", "with no status line of yours, nothing shows");
        std::fs::remove_dir_all(&home).ok();
    }

    #[test]
    fn install_and_remove_leave_other_hooks_alone() {
        let theirs = json!({ "type": "command", "command": "orca-hook" });
        let original = json!({ "model": "opus", "hooks": { "Stop": [{ "hooks": [theirs] }] } });
        let mut v = original.clone();
        add_hooks(&mut v).unwrap();
        add_hooks(&mut v).unwrap();
        assert_eq!(v["hooks"]["Stop"].as_array().unwrap().len(), 2, "installing twice adds it once");
        assert!(EVENTS.iter().all(|ev| has_ours(&v["hooks"][ev])));
        remove_hooks(&mut v);
        assert_eq!(v, original);
    }

    #[test]
    fn records_sessions_in_the_offices_own_terminals() {
        let home = std::env::temp_dir().join(format!("ao-hook-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&home).unwrap();
        run_hook(&home, &[("AGENT_OFFICE_TERMINAL", "pty:abc")], r#"{"session_id":"s-1","hook_event_name":"SessionStart"}"#);
        let file = std::fs::read_dir(home.join(".agent-office/sessions")).unwrap().flatten().next().unwrap();
        let v: Value = serde_json::from_str(&std::fs::read_to_string(file.path()).unwrap()).unwrap();
        assert_eq!(Session::parse(&v, 0).unwrap().pty.as_deref(), Some("pty:abc"));
        let settings: Value = serde_json::from_str(&session_settings()).unwrap();
        assert!(EVENTS.iter().all(|ev| has_ours(&settings["hooks"][ev])));
        assert!(settings["statusLine"]["command"].as_str().unwrap().contains("usage.json"));
        std::fs::remove_dir_all(&home).ok();
    }

    #[test]
    fn clear_is_not_the_end() {
        let s = |reason: &str| Session { event: "SessionEnd".into(), reason: Some(reason.into()), ..Default::default() };
        assert!(!s("clear").ended());
        assert!(s("prompt_input_exit").ended());
    }
}
