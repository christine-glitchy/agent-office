//! Character collections the user imported, read from `characters/<collection>/` in the app data
//! folder (format 2, see `docs/specs/phase3-batch1.md`). Read-only: the importer writes them.
//!
//! Each collection is `collection.json` plus the PNG sheet(s) it names, sent to the webview as
//! data URLs. Nothing is followed out of a collection's folder, only `.png` files that really are
//! PNGs are read, and sizes are capped. A bad collection is skipped with a log line; the rest load.

use base64::Engine;
use serde::Serialize;
use serde_json::Value;
use std::collections::BTreeMap;
use std::io::Read;
use std::path::{Path, PathBuf};

pub const MAX_MANIFEST: u64 = 1024 * 1024;
pub const MAX_SHEET: u64 = 16 * 1024 * 1024;
/// All sheets of all collections together, so one call can't send the webview too much.
pub const MAX_TOTAL: u64 = 64 * 1024 * 1024;
const PNG_MAGIC: &[u8] = b"\x89PNG\r\n\x1a\n";
const MANIFEST: &str = "collection.json";

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Pack {
    /// The collection.json as written, with `provenance` always "original" or "imported".
    pub manifest: Value,
    /// Each sheet the manifest names, as a `data:image/png;base64,…` URL, by file name.
    pub sheets: BTreeMap<String, String>,
}

pub fn root(data_dir: &Path) -> PathBuf {
    data_dir.join("characters")
}

/// Every valid collection under `characters/`, in folder-name order.
pub fn list(data_dir: &Path) -> Vec<Pack> {
    let root = root(data_dir);
    let Ok(real_root) = root.canonicalize() else { return Vec::new() };
    let Ok(entries) = std::fs::read_dir(&real_root) else { return Vec::new() };
    let mut names: Vec<String> = entries.flatten().filter_map(|e| e.file_name().to_str().map(str::to_string)).collect();
    names.sort();
    let mut budget = MAX_TOTAL;
    let mut packs = Vec::new();
    for name in names {
        if !valid_collection_id(&name) {
            if !name.starts_with('.') {
                eprintln!("characters: skipping {name:?}: folder names are a-z, 0-9 and -, up to 32");
            }
            continue;
        }
        match load(&real_root, &name, budget) {
            Ok((pack, used)) => {
                budget -= used;
                packs.push(pack);
            }
            Err(why) => eprintln!("characters: skipping {name}: {why}"),
        }
    }
    packs
}

/// `[a-z0-9-]{1,32}`.
pub fn valid_collection_id(s: &str) -> bool {
    (1..=32).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// A sheet's file name: a plain `.png` name in the collection folder, nothing hidden, no folders.
fn valid_sheet_name(s: &str) -> bool {
    (5..=64).contains(&s.len())
        && s.ends_with(".png")
        && !s.starts_with('.')
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
        && !s.contains("..")
}

/// One collection, and how many sheet bytes it used. `real_root` is already canonical.
fn load(real_root: &Path, id: &str, budget: u64) -> Result<(Pack, u64), String> {
    let dir = real_root.join(id);
    let meta = std::fs::symlink_metadata(&dir).map_err(|e| e.to_string())?;
    if meta.file_type().is_symlink() || !meta.is_dir() {
        return Err("not a folder (links aren't followed)".into());
    }
    let text = read_capped(&dir, MANIFEST, MAX_MANIFEST)?;
    let mut manifest: Value = serde_json::from_slice(&text).map_err(|e| format!("{MANIFEST}: {e}"))?;
    let sheet_names = check_manifest(&mut manifest, id)?;
    let mut sheets = BTreeMap::new();
    let mut used = 0u64;
    for file in sheet_names {
        let bytes = read_capped(&dir, &file, MAX_SHEET)?;
        if !bytes.starts_with(PNG_MAGIC) {
            return Err(format!("{file} isn't a PNG"));
        }
        used += bytes.len() as u64;
        if used > budget {
            return Err(format!("over the {} MB limit for all collections together", MAX_TOTAL / 1024 / 1024));
        }
        let url = format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(&bytes));
        sheets.insert(file, url);
    }
    Ok((Pack { manifest, sheets }, used))
}

/// Checks the manifest is format 2 for this folder and returns the sheet files it names (`sheet`,
/// any `sheets`, and any character's own `sheet`). Fills in a missing or unknown `provenance` as
/// "imported", so nothing is ever labelled original by accident.
fn check_manifest(m: &mut Value, id: &str) -> Result<Vec<String>, String> {
    let obj = m.as_object_mut().ok_or("collection.json isn't an object")?;
    if obj.get("format").and_then(Value::as_u64) != Some(2) {
        return Err("not format 2".into());
    }
    if obj.get("id").and_then(Value::as_str) != Some(id) {
        return Err("its id doesn't match its folder name".into());
    }
    let characters = obj.get("characters").and_then(Value::as_array).ok_or("no characters list")?;
    let mut names: Vec<String> = Vec::new();
    let mut add = |v: Option<&Value>| -> Result<(), String> {
        match v {
            None | Some(Value::Null) => Ok(()),
            Some(Value::String(s)) if valid_sheet_name(s) => {
                if !names.contains(s) {
                    names.push(s.clone());
                }
                Ok(())
            }
            Some(other) => Err(format!("{other} isn't a PNG file name in the collection folder")),
        }
    };
    for c in characters {
        if !c.is_object() {
            return Err("a character isn't an object".into());
        }
        add(c.get("sheet"))?;
    }
    add(obj.get("sheet"))?;
    if let Some(list) = obj.get("sheets") {
        for s in list.as_array().ok_or("sheets isn't a list")? {
            add(Some(s))?;
        }
    }
    if names.is_empty() {
        return Err("no sheet".into());
    }
    let provenance = match obj.get("provenance").and_then(Value::as_str) {
        Some("original") => "original",
        _ => "imported",
    };
    obj.insert("provenance".into(), Value::String(provenance.into()));
    Ok(names)
}

/// Reads a plain file in `dir`, refusing links, anything that resolves outside `dir`, and files
/// over `cap` bytes (checked before and while reading).
fn read_capped(dir: &Path, file: &str, cap: u64) -> Result<Vec<u8>, String> {
    let path = dir.join(file);
    let meta = std::fs::symlink_metadata(&path).map_err(|e| format!("{file}: {e}"))?;
    if meta.file_type().is_symlink() || !meta.is_file() {
        return Err(format!("{file} isn't a plain file (links aren't followed)"));
    }
    let real = path.canonicalize().map_err(|e| format!("{file}: {e}"))?;
    if real.parent() != Some(dir) {
        return Err(format!("{file} is outside the collection"));
    }
    if meta.len() > cap {
        return Err(format!("{file} is over {} MB", cap / 1024 / 1024));
    }
    let mut bytes = Vec::with_capacity(meta.len() as usize);
    std::fs::File::open(&real)
        .and_then(|f| f.take(cap + 1).read_to_end(&mut bytes))
        .map_err(|e| format!("{file}: {e}"))?;
    if bytes.len() as u64 > cap {
        return Err(format!("{file} is over {} MB", cap / 1024 / 1024));
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp() -> PathBuf {
        let d = std::env::temp_dir().join(format!("ao-packs-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(root(&d)).unwrap();
        d
    }

    /// A tiny generated PNG-signature file; the backend only checks the signature.
    fn png(extra: usize) -> Vec<u8> {
        let mut b = PNG_MAGIC.to_vec();
        b.extend(std::iter::repeat(7u8).take(extra));
        b
    }

    fn collection(data: &Path, id: &str, manifest: Value, files: &[(&str, Vec<u8>)]) -> PathBuf {
        let dir = root(data).join(id);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join(MANIFEST), serde_json::to_vec(&manifest).unwrap()).unwrap();
        for (name, bytes) in files {
            std::fs::write(dir.join(name), bytes).unwrap();
        }
        dir
    }

    fn manifest(id: &str, sheet: &str) -> Value {
        json!({
            "format": 2, "id": id, "name": "Test", "provenance": "original", "height": 40, "sheet": sheet,
            "characters": [{ "id": "c1", "name": "One", "body": [0, 0, 8, 8], "portrait": [0, 0, 8, 8], "sig": "x" }]
        })
    }

    #[test]
    fn a_valid_original_collection_loads() {
        let d = temp();
        collection(&d, "test-pack", manifest("test-pack", "sheet.png"), &[("sheet.png", png(4)), ("notes.txt", b"ignored".to_vec())]);
        let packs = list(&d);
        assert_eq!(packs.len(), 1);
        assert_eq!(packs[0].manifest["id"], "test-pack");
        assert_eq!(packs[0].manifest["provenance"], "original");
        assert_eq!(packs[0].manifest["characters"][0]["name"], "One");
        let url = &packs[0].sheets["sheet.png"];
        assert!(url.starts_with("data:image/png;base64,"));
        let decoded = base64::engine::general_purpose::STANDARD.decode(&url["data:image/png;base64,".len()..]).unwrap();
        assert_eq!(decoded, png(4));
        assert_eq!(packs[0].sheets.len(), 1, "only the sheets the manifest names");
        let v = serde_json::to_value(&packs[0]).unwrap();
        assert!(v["manifest"].is_object() && v["sheets"].is_object());
        std::fs::remove_dir_all(d).ok();
    }

    #[test]
    fn no_folder_means_no_collections() {
        let d = std::env::temp_dir().join(format!("ao-packs-{}", uuid::Uuid::new_v4()));
        assert!(list(&d).is_empty());
    }

    #[test]
    fn provenance_defaults_to_imported() {
        let d = temp();
        let mut m = manifest("a", "sheet.png");
        m.as_object_mut().unwrap().remove("provenance");
        collection(&d, "a", m, &[("sheet.png", png(1))]);
        let mut m = manifest("b", "sheet.png");
        m["provenance"] = json!("homemade");
        collection(&d, "b", m, &[("sheet.png", png(1))]);
        let packs = list(&d);
        assert_eq!(packs.len(), 2);
        assert!(packs.iter().all(|p| p.manifest["provenance"] == "imported"));
        std::fs::remove_dir_all(d).ok();
    }

    #[test]
    fn bad_collections_are_skipped_and_the_rest_load() {
        let d = temp();
        collection(&d, "good", manifest("good", "sheet.png"), &[("sheet.png", png(1))]);
        // Escaping the folder.
        collection(&d, "dots", manifest("dots", "../good/sheet.png"), &[]);
        collection(&d, "abs", manifest("abs", "/etc/passwd.png"), &[]);
        // Not a PNG: wrong extension, or a .png that isn't one.
        collection(&d, "svg", manifest("svg", "sheet.svg"), &[("sheet.svg", b"<svg/>".to_vec())]);
        collection(&d, "fake", manifest("fake", "sheet.png"), &[("sheet.png", b"GIF89a....".to_vec())]);
        // Wrong format, id or shape.
        let mut m = manifest("old", "sheet.png");
        m["format"] = json!(1);
        collection(&d, "old", m, &[("sheet.png", png(1))]);
        collection(&d, "other", manifest("someone-else", "sheet.png"), &[("sheet.png", png(1))]);
        collection(&d, "nosheet", manifest("nosheet", "missing.png"), &[]);
        std::fs::create_dir_all(root(&d).join("broken")).unwrap();
        std::fs::write(root(&d).join("broken").join(MANIFEST), b"{not json").unwrap();
        // Folder names outside [a-z0-9-].
        collection(&d, "Upper", manifest("Upper", "sheet.png"), &[("sheet.png", png(1))]);
        collection(&d, "under_score", manifest("under_score", "sheet.png"), &[("sheet.png", png(1))]);
        let packs = list(&d);
        let ids: Vec<&str> = packs.iter().map(|p| p.manifest["id"].as_str().unwrap()).collect();
        assert_eq!(ids, ["good"]);
        std::fs::remove_dir_all(d).ok();
    }

    #[test]
    fn links_are_not_followed() {
        let d = temp();
        let outside = std::env::temp_dir().join(format!("ao-packs-out-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&outside).unwrap();
        std::fs::write(outside.join("secret.png"), png(2)).unwrap();
        // A sheet that links out of the collection.
        let dir = collection(&d, "linked-sheet", manifest("linked-sheet", "sheet.png"), &[]);
        std::os::unix::fs::symlink(outside.join("secret.png"), dir.join("sheet.png")).unwrap();
        // A sheet that links to another file inside the collection: still refused (no links at all).
        let dir = collection(&d, "inner-link", manifest("inner-link", "sheet.png"), &[("real.png", png(1))]);
        std::os::unix::fs::symlink(dir.join("real.png"), dir.join("sheet.png")).unwrap();
        // A whole collection folder that is a link.
        collection(&outside, "elsewhere", manifest("elsewhere", "sheet.png"), &[("sheet.png", png(1))]);
        std::os::unix::fs::symlink(root(&outside).join("elsewhere"), root(&d).join("elsewhere")).unwrap();
        // A manifest that is a link.
        let dir = root(&d).join("linked-manifest");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("sheet.png"), png(1)).unwrap();
        std::fs::write(outside.join("m.json"), serde_json::to_vec(&manifest("linked-manifest", "sheet.png")).unwrap()).unwrap();
        std::os::unix::fs::symlink(outside.join("m.json"), dir.join(MANIFEST)).unwrap();
        assert!(list(&d).is_empty());
        std::fs::remove_dir_all(d).ok();
        std::fs::remove_dir_all(outside).ok();
    }

    #[test]
    fn oversize_files_are_refused() {
        let d = temp();
        // A manifest over 1 MB (valid JSON padded with a long string).
        let mut m = manifest("big-manifest", "sheet.png");
        m["pad"] = json!("x".repeat(MAX_MANIFEST as usize));
        collection(&d, "big-manifest", m, &[("sheet.png", png(1))]);
        // A sheet over 16 MB.
        collection(&d, "big-sheet", manifest("big-sheet", "sheet.png"), &[("sheet.png", png(MAX_SHEET as usize))]);
        assert!(list(&d).is_empty());
        std::fs::remove_dir_all(d).ok();
    }

    #[test]
    fn the_total_is_capped_across_collections() {
        let d = temp();
        // Five collections of ~15 MB each: the first four fit in 64 MB, the fifth doesn't.
        let size = 15 * 1024 * 1024;
        for id in ["p1", "p2", "p3", "p4", "p5"] {
            collection(&d, id, manifest(id, "sheet.png"), &[("sheet.png", png(size))]);
        }
        let ids: Vec<String> = list(&d).iter().map(|p| p.manifest["id"].as_str().unwrap().to_string()).collect();
        assert_eq!(ids, ["p1", "p2", "p3", "p4"]);
        std::fs::remove_dir_all(d).ok();
    }

    #[test]
    fn several_sheets_are_read_once_each() {
        let d = temp();
        let m = json!({
            "format": 2, "id": "multi", "sheets": ["a.png", "b.png"], "sheet": "a.png",
            "characters": [{ "id": "c1", "sheet": "b.png" }, { "id": "c2" }]
        });
        collection(&d, "multi", m, &[("a.png", png(1)), ("b.png", png(2))]);
        let packs = list(&d);
        assert_eq!(packs[0].sheets.keys().collect::<Vec<_>>(), ["a.png", "b.png"]);
        std::fs::remove_dir_all(d).ok();
    }

    #[test]
    fn names() {
        assert!(valid_collection_id("crew") && valid_collection_id("a-1") && valid_collection_id(&"a".repeat(32)));
        assert!(!valid_collection_id("") && !valid_collection_id(&"a".repeat(33)) && !valid_collection_id("..") && !valid_collection_id("A"));
        assert!(valid_sheet_name("sheet.png") && valid_sheet_name("sheet-2_x.png"));
        for bad in ["sheet.PNG", ".png", ".hidden.png", "a/b.png", "..png", "../x.png", "x.png.txt", "a\\b.png", "sheet"] {
            assert!(!valid_sheet_name(bad), "{bad}");
        }
    }
}
