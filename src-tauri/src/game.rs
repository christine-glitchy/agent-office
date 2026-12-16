//! The agency game: one-time Agency Firsts and the Concert Tour. Everything here is pure, so it
//! can be tested without the app; `lib.rs` calls it from the commands and saves the result.

use crate::office::lenient;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::sync::LazyLock;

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

/// Every field is read leniently, so a damaged one costs only itself, and fields a newer build
/// added are kept in `extra` so saving here doesn't lose them.
#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Game {
    #[serde(default, deserialize_with = "lenient")]
    pub mode: GameMode,
    /// Achievement id -> unix ms it was earned. A damaged entry is dropped on its own.
    #[serde(default, deserialize_with = "int_map")]
    pub milestones: BTreeMap<String, i64>,
    /// Theme id -> stops performed there. A damaged city or stop is dropped on its own.
    #[serde(default, deserialize_with = "tour_map")]
    pub tour: BTreeMap<String, Vec<String>>,
    /// Campus areas stepped into. A damaged entry is dropped on its own.
    #[serde(default, deserialize_with = "string_list")]
    pub visited: Vec<String>,
    #[serde(default, deserialize_with = "lenient")]
    pub welcomed: bool,
    /// Extras (decorations) earned: item id -> unix ms. Only ever grows. A damaged entry is
    /// dropped on its own.
    #[serde(default, deserialize_with = "int_map")]
    pub unlocked: BTreeMap<String, i64>,
    /// "Open everything": every extra is available, now and in future. One-way.
    #[serde(default, deserialize_with = "lenient")]
    pub open_all: bool,
    /// Fields a newer build added, kept as they are.
    #[serde(flatten)]
    pub extra: serde_json::Map<String, Value>,
}

/// A map of whole numbers, keeping the entries that are and dropping the rest.
fn int_map<'de, D: serde::Deserializer<'de>>(d: D) -> Result<BTreeMap<String, i64>, D::Error> {
    let v = Value::deserialize(d)?;
    Ok(match v {
        Value::Object(m) => m.into_iter().filter_map(|(k, v)| v.as_i64().map(|n| (k, n))).collect(),
        _ => BTreeMap::new(),
    })
}

/// The strings in a list, dropping anything else.
fn strings(v: Value) -> Option<Vec<String>> {
    match v {
        Value::Array(a) => Some(a.into_iter().filter_map(|x| x.as_str().map(str::to_string)).collect()),
        _ => None,
    }
}

/// A list of strings, keeping the entries that are strings and dropping the rest.
fn string_list<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Vec<String>, D::Error> {
    Ok(strings(Value::deserialize(d)?).unwrap_or_default())
}

/// City -> stops: a city that isn't a list is dropped, and in a list only the strings are kept.
fn tour_map<'de, D: serde::Deserializer<'de>>(d: D) -> Result<BTreeMap<String, Vec<String>>, D::Error> {
    Ok(match Value::deserialize(d)? {
        Value::Object(m) => m.into_iter().filter_map(|(k, v)| strings(v).map(|s| (k, s))).collect(),
        _ => BTreeMap::new(),
    })
}

/// One item in the shared extras catalogue, `src/game/extras.json` (also read by the frontend).
#[derive(Deserialize, Clone, Debug, PartialEq)]
pub struct Extra {
    pub id: String,
    pub kind: String,
    #[allow(dead_code)]
    pub name: String,
    /// "starter", or "achievement:<milestone id>".
    pub unlock: String,
    #[allow(dead_code)]
    #[serde(default)]
    pub earn: Option<String>,
}

#[derive(Deserialize)]
struct Catalogue {
    #[allow(dead_code)]
    format: u32,
    items: Vec<Extra>,
}

const CATALOGUE_JSON: &str = include_str!("../../src/game/extras.json");

/// The extras catalogue, parsed once. Empty if it can't be read (a test makes sure it can).
static CATALOGUE: LazyLock<Vec<Extra>> =
    LazyLock::new(|| serde_json::from_str::<Catalogue>(CATALOGUE_JSON).map(|c| c.items).unwrap_or_default());

pub fn extras() -> &'static [Extra] {
    &CATALOGUE
}

/// Whether `id` is an achievement the game can award.
#[cfg(test)]
pub fn is_milestone(id: &str) -> bool {
    FIRSTS.contains(&id)
        || ["sold-out", "world-tour"].contains(&id)
        || id.strip_prefix("tour-").is_some_and(|s| STOPS.contains(&s))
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
    /// Extras earned: item id -> unix ms.
    pub unlocked: BTreeMap<String, i64>,
    pub open_all: bool,
}

impl Game {
    pub fn view(&self) -> GameView {
        GameView {
            mode: self.mode,
            milestones: self.milestones.clone(),
            tour: self.tour.clone(),
            visited: self.visited.clone(),
            welcomed: self.welcomed,
            unlocked: self.unlocked.clone(),
            open_all: self.open_all,
        }
    }

    /// Earns an achievement once, stamped `now`, and any extras it unlocks. Nothing in `off`
    /// mode. Says whether it was new.
    pub fn award(&mut self, id: &str, now: i64) -> bool {
        if self.mode == GameMode::Off || self.milestones.contains_key(id) {
            return false;
        }
        self.milestones.insert(id.to_string(), now);
        self.grant_unlocks(now);
        true
    }

    /// Adds every catalogue extra whose achievement has been earned to `unlocked`, stamped `now`.
    /// Nothing in `off` mode; nothing is ever removed. Also run at start-up, so achievements
    /// earned before extras existed unlock their items. Says whether anything was added.
    pub fn grant_unlocks(&mut self, now: i64) -> bool {
        if self.mode == GameMode::Off {
            return false;
        }
        let mut changed = false;
        for item in extras() {
            let earned = item.unlock.strip_prefix("achievement:").is_some_and(|m| self.milestones.contains_key(m));
            if earned && !self.unlocked.contains_key(&item.id) {
                self.unlocked.insert(item.id.clone(), now);
                changed = true;
            }
        }
        changed
    }

    /// Whether an extra can be chosen: a starter, earned, or everything opened. Whatever the
    /// game mode (off keeps what's earned). Unknown ids aren't available.
    pub fn available(&self, id: &str) -> bool {
        extras().iter().any(|item| {
            item.id == id && (self.open_all || item.unlock == "starter" || self.unlocked.contains_key(id))
        })
    }

    /// "Open everything". One-way: nothing turns it off. Says whether it changed.
    pub fn open_all_extras(&mut self) -> bool {
        let changed = !self.open_all;
        self.open_all = true;
        changed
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
        assert_eq!(keys, vec!["milestones", "mode", "openAll", "tour", "unlocked", "visited", "welcomed"]);
        assert_eq!(view["welcomed"], false);
    }

    #[test]
    fn the_extras_catalogue_parses_and_names_real_achievements() {
        let c: Catalogue = serde_json::from_str(CATALOGUE_JSON).expect("extras.json parses");
        assert_eq!(c.format, 1);
        assert_eq!(extras().len(), c.items.len());
        assert!(!extras().is_empty());
        let mut ids: Vec<&str> = extras().iter().map(|i| i.id.as_str()).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), extras().len(), "ids are unique");
        for item in extras() {
            assert_eq!(item.kind, "decoration", "{}", item.id);
            assert!(!item.id.is_empty() && item.id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-'), "{}", item.id);
            match item.unlock.strip_prefix("achievement:") {
                Some(m) => {
                    assert!(is_milestone(m), "{} names an unknown achievement {m}", item.id);
                    assert!(!COMMAND_FIRSTS.iter().any(|(_, f)| *f == m), "{} is earned through work", item.id);
                }
                None => assert_eq!(item.unlock, "starter", "{}", item.id),
            }
        }
        assert!(is_milestone("tour-fan-meeting") && is_milestone("open-house") && is_milestone("world-tour"));
        assert!(!is_milestone("tour-encore") && !is_milestone("nope"));
    }

    fn earned_item() -> &'static Extra {
        extras().iter().find(|i| i.unlock == "achievement:tour-recording").expect("an item for tour-recording")
    }

    #[test]
    fn playing_a_stop_unlocks_its_item_and_unlocks_only_grow() {
        let item = earned_item();
        let mut g = Game::default();
        assert!(!g.available(&item.id));
        assert!(g.available(&extras().iter().find(|i| i.unlock == "starter").unwrap().id));
        assert!(!g.available("not-an-item"));
        g.event("perform", "recording", "dream", 10).unwrap();
        assert_eq!(g.unlocked.get(&item.id), Some(&10));
        assert!(g.available(&item.id));
        // Nothing ever removes it: replays, Off, even losing the milestone.
        g.event("perform", "recording", "midnight", 20).unwrap();
        assert_eq!(g.unlocked.get(&item.id), Some(&10), "keeps the first date");
        g.mode = GameMode::Off;
        assert!(g.available(&item.id), "earned stays choosable when off");
        g.mode = GameMode::On;
        g.milestones.clear();
        assert!(!g.grant_unlocks(30));
        assert_eq!(g.unlocked.get(&item.id), Some(&10));
    }

    #[test]
    fn existing_achievements_unlock_their_items() {
        let mut g = Game::default();
        for m in ["tour-fan-meeting", "tour-recording", "open-house", "world-tour", "debut"] {
            g.milestones.insert(m.into(), 1);
        }
        assert!(g.grant_unlocks(5));
        let expected: Vec<&str> = extras().iter().filter(|i| i.unlock != "starter").map(|i| i.id.as_str()).collect();
        let mut got: Vec<&str> = g.unlocked.keys().map(String::as_str).collect();
        got.sort();
        let mut expected = expected;
        expected.sort();
        assert_eq!(got, expected);
        assert!(g.unlocked.values().all(|t| *t == 5));
        assert!(!g.grant_unlocks(6), "only once");
        // Off: nothing new, until it's back on.
        let mut g = Game { mode: GameMode::Off, ..Default::default() };
        g.milestones.insert("open-house".into(), 1);
        assert!(!g.grant_unlocks(5));
        assert!(g.unlocked.is_empty());
        g.mode = GameMode::Quiet;
        assert!(g.grant_unlocks(7));
        assert_eq!(g.unlocked.len(), 1);
    }

    #[test]
    fn off_unlocks_nothing_new() {
        let mut g = Game { mode: GameMode::Off, ..Default::default() };
        assert_eq!(g.event("perform", "recording", "dream", 1), Ok(false));
        for a in AREAS {
            g.event("visit", a, "dream", 1).unwrap();
        }
        assert!(g.unlocked.is_empty() && g.milestones.is_empty());
        assert!(!g.available(&earned_item().id));
    }

    #[test]
    fn open_everything_is_one_way() {
        let mut g = Game::default();
        assert!(g.open_all_extras());
        assert!(!g.open_all_extras(), "idempotent");
        assert!(g.open_all);
        assert!(extras().iter().all(|i| g.available(&i.id)));
        assert!(g.unlocked.is_empty(), "opening doesn't fake earning");
        g.mode = GameMode::Off;
        assert!(extras().iter().all(|i| g.available(&i.id)));
        assert!(!g.available("not-an-item"));
        assert_eq!(serde_json::to_value(g.view()).unwrap()["openAll"], true);
    }

    #[test]
    fn saved_unlocks_round_trip_and_damage_costs_only_itself() {
        // Saved before unlocks: loads with none.
        let old: Game = serde_json::from_str(r#"{"mode":"quiet","milestones":{"debut":3},"welcomed":true}"#).unwrap();
        assert!(old.unlocked.is_empty() && !old.open_all && old.extra.is_empty());
        assert_eq!(old.milestones.get("debut"), Some(&3));
        // With them: round trip.
        let mut g = old.clone();
        g.unlocked.insert("fountain".into(), 9);
        g.open_all = true;
        let v = serde_json::to_value(&g).unwrap();
        assert_eq!(v["unlocked"]["fountain"], 9);
        assert_eq!(v["openAll"], true);
        assert_eq!(serde_json::from_value::<Game>(v).unwrap(), g);
        // Damaged fields: each costs only itself.
        let d: Game = serde_json::from_str(
            r#"{"mode":5,"milestones":{"debut":3},"tour":"x","visited":[1],"welcomed":"yes","unlocked":{"fountain":9,"bad":"x","worse":null},"openAll":"no"}"#,
        )
        .unwrap();
        assert_eq!(d.mode, GameMode::On);
        assert_eq!(d.milestones.get("debut"), Some(&3));
        assert!(d.tour.is_empty() && d.visited.is_empty() && !d.welcomed && !d.open_all);
        assert_eq!(d.unlocked, BTreeMap::from([("fountain".to_string(), 9)]));
        let d: Game = serde_json::from_str(r#"{"milestones":{"debut":3},"unlocked":[1]}"#).unwrap();
        assert!(d.unlocked.is_empty());
        assert_eq!(d.milestones.len(), 1);
    }

    #[test]
    fn one_bad_entry_costs_only_itself() {
        let g: Game = serde_json::from_str(r#"{"milestones":{"debut":3,"x":1.5,"y":"z","open-house":4}}"#).unwrap();
        assert_eq!(g.milestones, BTreeMap::from([("debut".to_string(), 3), ("open-house".to_string(), 4)]));
        let g: Game = serde_json::from_str(r#"{"tour":{"dream":["rehearsal",7,"finale"],"midnight":"x","euphoria":null,"pink-venom":["showcase"]}}"#).unwrap();
        assert_eq!(
            g.tour,
            BTreeMap::from([
                ("dream".to_string(), vec!["rehearsal".to_string(), "finale".to_string()]),
                ("pink-venom".to_string(), vec!["showcase".to_string()]),
            ])
        );
        let g: Game = serde_json::from_str(r#"{"visited":["lobby",{"a":1},null,"cafe"],"milestones":{"debut":3}}"#).unwrap();
        assert_eq!(g.visited, vec!["lobby", "cafe"]);
        assert_eq!(g.milestones.len(), 1);
        // Whole fields of the wrong shape cost only themselves.
        let g: Game = serde_json::from_str(r#"{"milestones":[1],"tour":3,"visited":{"a":1},"welcomed":true}"#).unwrap();
        assert!(g.milestones.is_empty() && g.tour.is_empty() && g.visited.is_empty() && g.welcomed);
    }

    #[test]
    fn a_game_keeps_fields_from_a_newer_build() {
        let v = serde_json::json!({"mode": "on", "welcomed": true, "badges": {"x": [1, 2]}, "streak": 4});
        let g: Game = serde_json::from_value(v.clone()).unwrap();
        assert_eq!(g.extra["badges"], v["badges"]);
        let back = serde_json::to_value(&g).unwrap();
        assert_eq!(back["badges"], v["badges"]);
        assert_eq!(back["streak"], 4);
        assert!(serde_json::to_value(g.view()).unwrap().get("badges").is_none(), "not in the view");
    }
}
