use std::{fs, path::Path};

/// The website's own letters, for the one page the app draws itself. They are kept once, with the website.
const LETTERS: [&str; 3] = ["young-serif-latin-400-normal.woff2", "schibsted-grotesk-latin-400-normal.woff2", "schibsted-grotesk-latin-600-normal.woff2"];

fn main() {
    let to = Path::new("../ui/fonts");
    fs::create_dir_all(to).expect("ui/fonts");
    for name in LETTERS {
        let from = Path::new("../../../src/lib/ui/fonts").join(name);
        println!("cargo:rerun-if-changed={}", from.display());
        fs::copy(&from, to.join(name)).unwrap_or_else(|error| panic!("{}: {error}", from.display()));
    }
    println!("cargo:rerun-if-changed=../ui");
    tauri_build::build()
}
