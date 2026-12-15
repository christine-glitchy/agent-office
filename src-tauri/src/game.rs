//! The agency game: one-time Agency Firsts and the Concert Tour. Everything here is pure, so it
//! can be tested without the app; `lib.rs` calls it from the commands and saves the result.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// The seven campus areas you can step into.
pub const AREAS: [&str; 7] = ["lobby", "performance", "sound", "styling", "lounge", "cafe", "dreamscape"];
/// The five Concert Tour stops.
pub const STOPS: [&str; 5] = ["rehearsal", "recording", "fan-meeting", "showcase", "finale"];
/// The campus themes, each a tour city. Summer has no campus, so no tour.
pub const CITIES: [&str; 4] = ["pink-venom", "dream", "euphoria", "midnight"];
/// The Agency Firsts. The frontend's catalogue (`src/game/achievements.ts`) must match these.
#[allow(dead_code)]
pub const FIRSTS: [&str; 8] =
    ["debut", "fan-letter", "q-and-a", "new-studio", "full-line-up", "makeover", "concept-change", "open-house"];

/// Which First each existing command earns once it has succeeded. `set_look` only counts when a
/// look is chosen (not cleared) and `set_theme` only when the theme actually changes; `lib.rs`
/// checks those before calling `Game::command`.
pub const COMMAND_FIRSTS: [(&str, &str); 8] = [
    ("delegate", "debut"),
    ("mark_seen", "fan-letter"),
    ("answer_ask", "q-and-a"),
    ("answer_request", "q-and-a"),
    ("choose_route", "q-and-a"),
    ("add_room", "new-studio"),
    ("set_look", "makeover"),
    ("set_theme", "concept-change"),
];

/// `on` earns and toasts, `quiet` earns without toasts, `off` earns nothing (progress is kept).
/// Saved as a plain string; anything unrecognised reads as `on`, so a bad value can never stop
/// `office.json` loading.
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Default, Debug)]
#[serde(from = "String", into = "String")]
pub enum GameMode {
    #[default]
    On,
    Quiet,
    Off,
}

impl GameMode {
    pub fn parse(s: &str) -> Option<GameMode> {
        match s {
            "on" => Some(GameMode::On),
            "quiet" => Some(GameMode::Quiet),
            "off" => Some(GameMode::Off),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            GameMode::On => "on",
            GameMode::Quiet => "quiet",
            GameMode::Off => "off",
        }
    }
}

impl From<String> for GameMode {
    fn from(s: String) -> Self {
        GameMode::parse(&s).unwrap_or_default()
    }
}

impl From<GameMode> for String {
    fn from(m: GameMode) -> Self {
        m.as_str().to_string()
    }
}

#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Game {
    pub mode: GameMode,
    /// Achievement id -> unix ms it was earned.
    pub milestones: BTreeMap<String, i64>,
    /// Theme id -> stops performed there.
    pub tour: BTreeMap<String, Vec<String>>,
    /// Campus areas stepped into.
    pub visited: Vec<String>,
    pub welcomed: bool,
}

/// What the frontend sees, in the snapshot and from `game_event`.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GameView {
    pub mode: GameMode,
    pub milestones: BTreeMap<String, i64>,
    pub tour: BTreeMap<String, Vec<String>>,
    pub visited: Vec<String>,
    /// Whether the first-launch welcome has run; until it has, what's earned isn't a baseline yet.
    pub welcomed: bool,
}

impl Game {
    pub fn view(&self) -> GameView {
        GameView {
            mode: self.mode,
            milestones: self.milestones.clone(),
            tour: self.tour.clone(),
            visited: self.visited.clone(),
            welcomed: self.welcomed,
        }
    }

    /// Earns an achievement once, stamped `now`. Nothing in `off` mode. Says whether it was new.
    pub fn award(&mut self, id: &str, now: i64) -> bool {
        if self.mode == GameMode::Off || self.milestones.contains_key(id) {
            return false;
        }
        self.milestones.insert(id.to_string(), now);
        true
    }

    /// Earns the First that an existing command gives, after it succeeded. Says whether it was new.
    pub fn command(&mut self, command: &str, now: i64) -> bool {
        match COMMAND_FIRSTS.iter().find(|(c, _)| *c == command) {
            Some((_, id)) => self.award(id, now),
            None => false,
        }
    }

    /// A game event from the frontend: `visit` + area, `perform` + stop (the city is `theme`),
    /// or `lineup` + "". Unknown kinds or details, and performing outside a campus theme, are
    /// errors; in `off` mode a valid event changes nothing. Says whether anything changed.
    pub fn event(&mut self, kind: &str, detail: &str, theme: &str, now: i64) -> Result<bool, String> {
        match kind {
            "visit" if !AREAS.contains(&detail) => return Err(format!("There's no {detail} area.")),
            "perform" if !STOPS.contains(&detail) => return Err(format!("There's no {detail} tour stop.")),
            "lineup" if !detail.is_empty() => return Err("A line-up has no detail.".into()),
            "visit" | "perform" | "lineup" => {}
            _ => return Err(format!("There's no {kind} event.")),
        }
        if self.mode == GameMode::Off {
            return Ok(false);
        }
        match kind {
            "visit" => {
                let mut changed = false;
                if !self.visited.iter().any(|a| a == detail) {
                    self.visited.push(detail.to_string());
                    changed = true;
                }
                if AREAS.iter().all(|a| self.visited.iter().any(|v| v == a)) {
                    changed |= self.award("open-house", now);
                }
                Ok(changed)
            }
            "perform" => {
                if !CITIES.contains(&theme) {
                    return Err("There's no tour on this campus.".into());
                }
                let mut changed = false;
                let stops = self.tour.entry(theme.to_string()).or_default();
                if !stops.iter().any(|s| s == detail) {
                    stops.push(detail.to_string());
                    changed = true;
                }
                changed |= self.award(&format!("tour-{detail}"), now);
                if self.sold_out(theme) {
                    changed |= self.award("sold-out", now);
                }
                if CITIES.iter().all(|c| self.sold_out(c)) {
                    changed |= self.award("world-tour", now);
                }
                Ok(changed)
            }
            _ => Ok(self.award("full-line-up", now)),
        }
    }

    /// Whether all five stops have been played in a city.
    pub fn sold_out(&self, city: &str) -> bool {
        self.tour.get(city).is_some_and(|played| STOPS.iter().all(|s| played.iter().any(|p| p == s)))
    }

    /// First launch: earns, silently, what's already true, then remembers it's been done. `theme`
    /// is the saved theme (empty if never picked). Looks aren't counted: they can be handed out
    /// automatically, so `makeover` only comes from choosing one. Waits while the game is off, so
    /// it runs when the game is first on. Says whether anything changed.
    pub fn welcome(&mut self, any_room: bool, theme: &str, now: i64) -> bool {
        if self.welcomed || self.mode == GameMode::Off {
            return false;
        }
        if any_room {
            self.award("new-studio", now);
        }
        if !theme.is_empty() && theme != "dream" && crate::office::THEMES.contains(&theme) {
            self.award("concept-change", now);
        }
        self.welcomed = true;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_command_awards_its_first_once() {
        let mut g = Game::default();
        for (cmd, id) in COMMAND_FIRSTS {
            let first = !g.milestones.contains_key(id);
            assert_eq!(g.command(cmd, 100), first, "{cmd}");
            assert_eq!(g.milestones.get(id), Some(&100));
            assert!(!g.command(cmd, 200), "{cmd} awards only once");
            assert_eq!(g.milestones.get(id), Some(&100), "{cmd} keeps the first date");
        }
        assert!(!g.command("rename_room", 300));
        assert_eq!(g.milestones.len(), 6);
    }

    #[test]
    fn every_award_is_in_the_catalogue() {
        for (_, id) in COMMAND_FIRSTS {
            assert!(FIRSTS.contains(&id), "{id}");
        }
        let mut g = Game::default();
        g.event("lineup", "", "dream", 1).unwrap();
        for a in AREAS {
            g.event("visit", a, "dream", 1).unwrap();
        }
        g.welcome(true, "midnight", 1);
        for (cmd, _) in COMMAND_FIRSTS {
            g.command(cmd, 1);
        }
        let mut earned: Vec<&str> = g.milestones.keys().map(String::as_str).collect();
        earned.sort();
        let mut all = FIRSTS.to_vec();
        all.sort();
        assert_eq!(earned, all);
    }

    #[test]
    fn off_earns_nothing_but_keeps_progress() {
        let mut g = Game::default();
        assert!(g.command("delegate", 1));
        g.mode = GameMode::Off;
        assert!(!g.command("mark_seen", 2));
        assert_eq!(g.event("perform", "finale", "dream", 3), Ok(false));
        assert_eq!(g.event("visit", "lobby", "dream", 3), Ok(false));
        assert_eq!(g.event("lineup", "", "dream", 3), Ok(false));
        assert!(!g.welcome(true, "midnight", 4), "the welcome waits while the game is off");
        assert!(!g.welcomed);
        assert_eq!(g.milestones.keys().collect::<Vec<_>>(), vec!["debut"]);
        assert!(g.tour.is_empty() && g.visited.is_empty());
        g.mode = GameMode::Quiet;
        assert!(g.command("mark_seen", 5), "quiet still earns");
    }

    #[test]
    fn validation_rejects_unknown_kinds_details_and_themes() {
        let mut g = Game::default();
        assert!(g.event("dance", "", "dream", 1).is_err());
        assert!(g.event("visit", "basement", "dream", 1).is_err());
        assert!(g.event("perform", "encore", "dream", 1).is_err());
        assert!(g.event("lineup", "x", "dream", 1).is_err());
        assert!(g.event("perform", "finale", "summer", 1).is_err());
        assert!(g.event("perform", "finale", "", 1).is_err());
        g.mode = GameMode::Off;
        assert!(g.event("visit", "basement", "dream", 1).is_err(), "still validated when off");
        assert!(g.milestones.is_empty());
        assert_eq!(GameMode::parse("loud"), None);
        assert_eq!(GameMode::parse("quiet"), Some(GameMode::Quiet));
    }

    #[test]
    fn sold_out_and_world_tour() {
        let mut g = Game::default();
        for s in &STOPS[..4] {
            assert_eq!(g.event("perform", s, "dream", 1), Ok(true));
        }
        assert_eq!(g.event("perform", "rehearsal", "dream", 2), Ok(false), "replaying changes nothing");
        assert!(!g.milestones.contains_key("sold-out"));
        g.event("perform", "finale", "euphoria", 3).unwrap();
        assert!(!g.milestones.contains_key("sold-out"), "stops in different cities don't add up");
        g.event("perform", "finale", "dream", 4).unwrap();
        assert_eq!(g.milestones.get("sold-out"), Some(&4));
        assert_eq!(g.milestones.get("tour-finale"), Some(&3), "first at that stop in any city");
        for c in CITIES {
            for s in STOPS {
                g.event("perform", s, c, 9).unwrap();
            }
        }
        assert_eq!(g.milestones.get("world-tour"), Some(&9));
        assert_eq!(g.milestones.get("sold-out"), Some(&4));
        assert_eq!(g.tour.len(), 4);
        assert!(g.tour.values().all(|v| v.len() == 5));
        for s in STOPS {
            assert!(g.milestones.contains_key(&format!("tour-{s}")));
        }
    }

    #[test]
    fn open_house_and_lineup() {
        let mut g = Game::default();
        for a in &AREAS[..6] {
            g.event("visit", a, "summer", 1).unwrap();
        }
        g.event("visit", "lobby", "dream", 1).unwrap();
        assert_eq!(g.visited.len(), 6);
        assert!(!g.milestones.contains_key("open-house"));
        g.event("visit", "dreamscape", "dream", 2).unwrap();
        assert_eq!(g.milestones.get("open-house"), Some(&2));
        assert_eq!(g.event("lineup", "", "dream", 3), Ok(true));
        assert_eq!(g.event("lineup", "", "dream", 4), Ok(false));
        assert_eq!(g.milestones.get("full-line-up"), Some(&3));
    }

    #[test]
    fn first_launch_welcome() {
        let mut g = Game::default();
        assert!(g.welcome(true, "pink-venom", 7));
        assert!(g.welcomed && g.view().welcomed);
        assert_eq!(g.milestones.keys().collect::<Vec<_>>(), vec!["concept-change", "new-studio"], "never makeover");
        assert!(!g.welcome(true, "midnight", 8), "only once");

        let mut g = Game::default();
        assert!(g.welcome(false, "dream", 1));
        assert!(g.milestones.is_empty(), "the default theme isn't a change");
        let mut g = Game::default();
        g.welcome(false, "", 1);
        assert!(g.milestones.is_empty() && g.welcomed);

        // Off at first launch: nothing earned and not welcomed, until the game is turned on.
        let mut g = Game { mode: GameMode::Off, ..Default::default() };
        assert!(!g.welcome(true, "midnight", 1));
        assert!(!g.welcomed && g.milestones.is_empty());
        g.mode = GameMode::Quiet;
        assert!(g.welcome(true, "midnight", 2));
        assert!(g.welcomed);
        assert_eq!(g.milestones.keys().collect::<Vec<_>>(), vec!["concept-change", "new-studio"]);
    }

    #[test]
    fn saved_shape_and_lenient_mode() {
        let mut g = Game::default();
        g.mode = GameMode::Quiet;
        g.command("delegate", 5);
        let v = serde_json::to_value(&g).unwrap();
        assert_eq!(v["mode"], "quiet");
        assert_eq!(v["milestones"]["debut"], 5);
        assert_eq!(v["welcomed"], false);
        let back: Game = serde_json::from_value(v).unwrap();
        assert_eq!(back, g);
        let odd: Game = serde_json::from_str(r#"{"mode":"loud","visited":["lobby"]}"#).unwrap();
        assert_eq!(odd.mode, GameMode::On);
        assert_eq!(odd.visited, vec!["lobby"]);
        let view = serde_json::to_value(g.view()).unwrap();
        let mut keys: Vec<&String> = view.as_object().unwrap().keys().collect();
        keys.sort();
        assert_eq!(keys, vec!["milestones", "mode", "tour", "visited", "welcomed"]);
        assert_eq!(view["welcomed"], false);
    }
}
