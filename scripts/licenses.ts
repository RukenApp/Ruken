// The licenses of the code and fonts other people made that Ruken gives out, as text files the Licenses page links to. Most of
// those licenses ask that they travel with every copy.
//
// `siteLicenses()` is a Vite plugin: each build writes /licenses-site.txt from what a browser really downloads.
// `node scripts/licenses.ts` writes static/licenses-computer.txt from the computer app's Cargo.lock. Run it when that changes: a
// test says when. It needs Rust, and downloads the packages it reads.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

export interface Made {
  name: string;
  version: string;
  license: string;
  /** Where its source is. */
  from: string;
  /** What its own license files say. */
  texts: string[];
}

const LICENSE_FILE = /^(licen[cs]e|copying|copyright|notice|unlicense)/i;

/** Every license file in a package's own folder. */
export const textsIn = (folder: string) =>
  readdirSync(folder, { withFileTypes: true })
    .filter(file => file.isFile() && LICENSE_FILE.test(file.name) && !/\.(js|ts|json|html|spdx)$/i.test(file.name))
    .map(({ name }) => name)
    .sort()
    .map(name => readFileSync(join(folder, name), "utf8").replaceAll("\r\n", "\n").trim())
    .filter(text => text !== "");

/** One file: each thing by name, then each license's words once, with the names they are for. */
export function licenseFile(heading: string, made: Made[]) {
  const sorted = made.toSorted(
    (a, b) => a.name.localeCompare(b.name, "en") || a.version.localeCompare(b.version, "en"),
  );
  const label = ({ name, version }: Made) => (version ? `${name} ${version}` : name);
  const byText = Map.groupBy(
    sorted.flatMap(one => one.texts.map(text => ({ one, text }))),
    ({ text }) => text,
  );
  const line = "=".repeat(80);
  return [
    heading,
    ...sorted.map(one => `${label(one)}\n  ${one.license}\n  ${one.from}`),
    ...[...byText].map(
      ([text, uses]) => `${line}\n${[...new Set(uses.map(({ one }) => label(one)))].join(", ")}\n${line}\n\n${text}`,
    ),
  ]
    .join("\n\n")
    .concat("\n");
}

interface PackageJson {
  name?: string;
  version?: string;
  license?: string;
  homepage?: string;
  repository?: string | { url?: string };
}

/** The npm package a built file came from, or null for one of ours. */
export function packageOf(id: string): Made | null {
  const at = id.lastIndexOf("/node_modules/");
  if (at < 0) return null;
  const [scope, name] = id.slice(at + "/node_modules/".length).split("/");
  const called = scope!.startsWith("@") ? `${scope}/${name}` : scope!;
  const start = id
    .slice(0, at)
    .replace(/^\0+/, "")
    .replace(/^\/@fs/, "");
  const folder = join(start, "node_modules", called);
  const { version = "", license = "" } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as PackageJson;
  const texts = textsIn(folder);
  return {
    name: called,
    version,
    // One that only ships the words says which license in their first line.
    license: license || (texts[0]?.split("\n")[0] ?? ""),
    from: `https://www.npmjs.com/package/${called}/v/${version}`,
    texts,
  };
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8").trim();
/** What is copied into the repository by hand, with its license beside it. */
export const copied = (): Made[] => [
  {
    name: "Schibsted Grotesk (font)",
    version: "",
    license: "OFL-1.1",
    from: "https://github.com/schibsted/schibsted-grotesk",
    texts: [read("src/lib/ui/fonts/schibsted-grotesk-LICENSE.txt")],
  },
  {
    name: "Young Serif (font)",
    version: "",
    license: "OFL-1.1",
    from: "https://github.com/noirblancrouge/YoungSerif",
    texts: [read("src/lib/ui/fonts/young-serif-LICENSE.txt")],
  },
  {
    name: "Simple Icons (icons of other places a maker links to)",
    version: "",
    license: "CC0-1.0",
    from: "https://simpleicons.org",
    texts: [read("src/features/profiles/library/social-icons-LICENSE.txt")],
  },
];

export function siteLicenses(): Plugin {
  return {
    name: "ruken-licenses",
    apply: "build",
    applyToEnvironment: environment => environment.name === "client",
    generateBundle(_options, bundle) {
      const made = new Map<string, Made>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const id of chunk.moduleIds) {
          const one = packageOf(id);
          if (!one) continue;
          // A package with no license can't be given out, and one that forgot its words still needs them looked up.
          if (!one.license) this.error(`${one.name} says no license.`);
          made.set(`${one.name} ${one.version}`, one);
        }
      }
      this.emitFile({
        type: "asset",
        fileName: "licenses-site.txt",
        source: licenseFile("Code and fonts other people made that your browser downloads with Ruken.", [
          ...copied(),
          ...made.values(),
        ]),
      });
    },
  };
}

interface Cargo {
  packages: {
    id: string;
    name: string;
    version: string;
    license: string | null;
    license_file: string | null;
    manifest_path: string;
    source: string | null;
  }[];
  resolve: {
    root: string;
    nodes: { id: string; deps: { pkg: string; dep_kinds: { kind: string | null }[] }[] }[];
  };
}
const LOCK = "apps/desktop/src-tauri/Cargo.lock";
/** What the computer app's file says it was made from. */
export const lockLine = () =>
  `Made from Cargo.lock ${createHash("sha256")
    .update(readFileSync(join(root, LOCK)))
    .digest("hex")}.`;

/** What is inside the computer app: everything it is built from, without what only builds it, on each system it is made for. */
function computerLicenses() {
  const targets = ["aarch64-apple-darwin", "x86_64-apple-darwin", "x86_64-pc-windows-msvc", "x86_64-unknown-linux-gnu"];
  const made = new Map<string, Made>();
  for (const target of targets) {
    const answer = execFileSync(
      "cargo",
      ["metadata", "--format-version", "1", "--locked", "--filter-platform", target],
      {
        cwd: join(root, dirname(LOCK)),
        encoding: "utf8",
        maxBuffer: 1 << 28,
      },
    );
    const { packages, resolve } = JSON.parse(answer) as Cargo;
    const nodes = new Map(resolve.nodes.map(node => [node.id, node])),
      inside = new Set<string>();
    const visit = (id: string) => {
      if (inside.has(id)) return;
      inside.add(id);
      for (const { pkg, dep_kinds } of nodes.get(id)!.deps) if (dep_kinds.some(({ kind }) => kind === null)) visit(pkg);
    };
    visit(resolve.root);
    for (const one of packages) {
      if (!inside.has(one.id) || one.source === null) continue;
      if (!one.license && !one.license_file) throw new Error(`${one.name} says no license.`);
      made.set(one.id, {
        name: one.name,
        version: one.version,
        license: one.license ?? "Its own license, below",
        from: `https://crates.io/crates/${one.name}/${one.version}`,
        texts: textsIn(dirname(one.manifest_path)),
      });
    }
  }
  const rust = join(
    execFileSync("rustc", ["--print", "sysroot"], { encoding: "utf8" }).trim(),
    "share/doc/rust/licenses",
  );
  const words = (license: string) => readFileSync(join(rust, `${license}.txt`), "utf8").trim();
  // Some packages name their license and leave its words out. They get the words as everyone writes them, or another package's with the same license.
  for (const one of made.values()) {
    if (one.texts.length) continue;
    const known = ["MIT", "Apache-2.0"].find(license => one.license.split(/ OR |\//).includes(license)),
      same = [...made.values()].find(({ license, texts }) => license === one.license && texts.length);
    const text = known ? words(known) : same?.texts[0];
    if (!text) throw new Error(`${one.name} comes without its license's words.`);
    one.texts = [text.replace("<year> <copyright holders>", `the authors of ${one.name}`)];
  }
  made.set("rust", {
    name: "The Rust standard library",
    version: "",
    license: "MIT OR Apache-2.0",
    from: "https://github.com/rust-lang/rust",
    texts: [words("MIT").replace("<year> <copyright holders>", "The Rust Project contributors"), words("Apache-2.0")],
  });
  const heading = `Code other people made that is inside Ruken's computer app. Each one's source is at the address beside it.\n${lockLine()}`;
  return licenseFile(heading, [...made.values()]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(root, "static/licenses-computer.txt"), computerLicenses());
}
