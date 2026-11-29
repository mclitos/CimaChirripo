use std::{env, fs, path::PathBuf};

use serde_json::Value;

const MAP: &str = "maps/route-01.json";

fn node(value: &Value) -> String {
    let name = value.as_str().expect("map node must be a string");
    let symbol = name.replace('-', "_");
    assert!(!symbol.is_empty() && symbol.len() <= 32);
    assert!(symbol
        .bytes()
        .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_'));
    symbol
}

fn number(value: &Value) -> u32 {
    u32::try_from(value.as_u64().expect("map number must be unsigned"))
        .expect("map number must fit u32")
}

fn main() {
    println!("cargo:rerun-if-changed={MAP}");
    let map: Value = serde_json::from_str(&fs::read_to_string(MAP).expect("read route 01"))
        .expect("parse route 01");
    let start = node(&map["start"]);
    let finish = node(&map["finish"]);
    let moves = number(&map["budget"]["moves"]);
    let energy = number(&map["budget"]["energy"]);
    let mut source = format!(
        "const START: &str = {start:?};\nconst SUMMIT: &str = {finish:?};\nconst MAX_MOVES: u32 = {moves};\nconst ENERGY: u32 = {energy};\nconst EDGES: &[(&str, &str, u32)] = &[\n"
    );
    for trail in map["trails"]
        .as_object()
        .expect("trails must be an object")
        .values()
    {
        for edge in trail.as_array().expect("trail must be an array") {
            let from = node(&edge["from"]);
            let to = node(&edge["to"]);
            let energy = number(&edge["energy"]);
            source.push_str(&format!("    ({from:?}, {to:?}, {energy}),\n"));
        }
    }
    source.push_str("];\n");
    let output = PathBuf::from(env::var_os("OUT_DIR").expect("get Cargo output directory"));
    fs::write(output.join("route.rs"), source).expect("write generated route");
}
