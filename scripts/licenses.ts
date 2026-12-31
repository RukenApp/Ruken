// The licenses of the code and fonts other people made that Ruken gives out, as text files the Licenses page links to. Most of
// those licenses ask that they travel with every copy.
//
// `siteLicenses()` is a Vite plugin: each build writes /licenses-site.txt from what a browser really downloads.
// `node scripts/licenses.ts` writes static/licenses-computer.txt from the computer app's Cargo.lock, and static/licenses-phone.txt from
// the Android app's libraries. Run it when either changes: a test says when. It needs Rust, Java 21 and `pnpm install` in apps/phone, and
// downloads the packages it reads.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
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

/** An npm package as it is in this folder. */
function packageIn(folder: string, called: string): Made {
  const { version = "", license = "" } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as PackageJson;
  const texts = textsIn(folder);
  return {
    name: called,
    version,
    // One that only ships the words says which license in their first line.
    license: license || (texts[0]?.split("\n")[0] ?? ""),
    from: npm(called, version),
    texts,
  };
}
const npm = (name: string, version: string) =>
  `https://www.npmjs.com/package/${name}${version === "" ? "" : `/v/${version}`}`;

const MODULES = "/node_modules/";
/** Where a built file's package is, and what it is called. Null for one of ours. */
function placeOf(id: string) {
  const at = id.lastIndexOf(MODULES);
  if (at < 0) return null;
  const [scope, name] = id.slice(at + MODULES.length).split("/");
  const called = scope!.startsWith("@") ? `${scope}/${name}` : scope!;
  const start = id
    .slice(0, at)
    .replace(/^\0+/, "")
    .replace(/^\/@fs/, "");
  return { modules: join(start, "node_modules"), called };
}

/** The npm package a built file came from, or null for one of ours. */
export function packageOf(id: string): Made | null {
  const place = placeOf(id);
  return place && packageIn(join(place.modules, place.called), place.called);
}

/** Where pnpm keeps one of every package that anything here asks for. */
const ALL = "node_modules/.pnpm/node_modules";
/** Packages found only inside another one, already built in, so npm brings no license for them. */
const KEPT: Record<string, { license: string; words: string }> = {
  "@sentry/rrweb": { license: "MIT", words: "scripts/library/licenses/rrweb.txt" },
  "@sentry/rrweb-snapshot": { license: "MIT", words: "scripts/library/licenses/rrweb.txt" },
};

/**
 * What a package built into this file before it was published, which its source map names. Throws for one whose license is nowhere here,
 * so a build never leaves a name out.
 */
export function insideOf(id: string): Made[] {
  const place = placeOf(id),
    map = `${id.replace(/^\0+/, "").replace(/[?#].*$/, "")}.map`;
  if (!place || !existsSync(map)) return [];
  const { sources = [] } = JSON.parse(readFileSync(map, "utf8")) as { sources?: (string | null)[] };
  const inside = new Map<string, Made>();
  for (const source of sources) {
    const found = source && placeOf(source.startsWith("/") ? source : `/${source}`);
    if (!found || found.called === place.called || inside.has(found.called)) continue;
    const { called } = found,
      // pnpm writes the version into the folder: `/fflate@0.4.8/`, `/@sentry+rrweb@2.48.2/`, or `/fflate/0.4.8/`.
      version = new RegExp(`/${called.replace("/", "[+/]")}[@/](\\d+\\.\\d+\\.[^/_(]+)`).exec(source)?.[1] ?? "",
      installed = join(root, ALL, called),
      kept = KEPT[called];
    const words = existsSync(join(installed, "package.json"))
      ? packageIn(installed, called)
      : kept && { license: kept.license, texts: [read(kept.words)] };
    if (!words)
      throw new Error(`${called} is inside ${place.called}, and its license is nowhere here. Add it to KEPT.`);
    inside.set(called, {
      name: called,
      version,
      license: words.license,
      from: npm(called, version),
      texts: words.texts,
    });
  }
  return [...inside.values()];
}

/** Vite's own few lines, which its builds put beside ours under a name with no file. */
function builder(id: string): Made | null {
  if (!/^\0?(vite|rolldown)\//.test(id)) return null;
  const called = id.replace("\0", "").split("/")[0]!,
    folder = called === "vite" ? join(root, "node_modules/vite") : besideVite(called);
  const one = packageIn(folder, called);
  // The rest of Vite's file is for what only builds Ruken.
  return { ...one, texts: one.texts.map(text => text.split("\n# Licenses of bundled dependencies")[0]!.trim()) };
}
const besideVite = (name: string) => join(realpathSync(join(root, "node_modules/vite")), "..", name);

/** Everything other people made in one built file. */
export function madeIn(id: string): Made[] {
  const one = packageOf(id) ?? builder(id);
  return one ? [one, ...insideOf(id)] : [];
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8").trim();
/** The fonts, copied into the repository by hand with their licenses beside them. The apps carry them too. */
export const fonts = (): Made[] => [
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
];
/** The fonts and icons the website gives out. */
export const copied = (): Made[] => [
  ...fonts(),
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
          for (const one of madeIn(id)) {
            // A package with no license can't be given out, and one that forgot its words still needs them looked up.
            if (!one.license || !one.texts.length) this.error(`${one.name} comes without its license.`);
            made.set(`${one.name} ${one.version}`, one);
          }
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
  const heading = `Code and fonts other people made that are inside Ruken's computer app. Each one's source is at the address beside it.\n${lockLine()}`;
  return licenseFile(heading, [...fonts(), ...made.values()]);
}

const PHONE = [
  "apps/phone/pnpm-lock.yaml",
  "apps/phone/android/variables.gradle",
  "apps/phone/android/app/build.gradle",
];
/** What the Android app's file says it was made from. */
export const phoneLine = () => {
  const hash = createHash("sha256");
  for (const path of PHONE) hash.update(readFileSync(join(root, path)));
  return `Made from the app's list of libraries ${hash.digest("hex")}.`;
};

/** Where Android's and everyone else's libraries are. */
const SHELVES = ["https://dl.google.com/dl/android/maven2", "https://repo1.maven.org/maven2"];
async function pomOf(group: string, name: string, version: string) {
  for (const shelf of SHELVES) {
    const from = `${shelf}/${group.replaceAll(".", "/")}/${name}/${version}/${name}-${version}.pom`;
    const answer = await fetch(from);
    if (answer.ok) return { from, pom: await answer.text() };
  }
  throw new Error(`${group}:${name}:${version} is on neither shelf.`);
}

/** The license a library names, or the one its parent does. */
async function licenseOf(pom: string): Promise<string> {
  const says = /<licenses>.*?<name>(.*?)<\/name>/s.exec(pom)?.[1]?.trim();
  if (says) return says;
  const parent = /<parent>(.*?)<\/parent>/s.exec(pom)?.[1];
  const [group, name, version] = ["groupId", "artifactId", "version"].map(
    part => new RegExp(`<${part}>(.*?)</${part}>`).exec(parent ?? "")?.[1],
  );
  return group && name && version ? licenseOf((await pomOf(group, name, version)).pom) : "";
}

/** What is inside the Android app: every library Gradle puts in it, and the fonts of the page it draws itself. */
async function phoneLicenses() {
  const apache = readFileSync(join(root, "scripts/library/licenses/apache-2.0.txt"), "utf8").trim();
  const tree = execFileSync(
    "./gradlew",
    [":app:dependencies", "--configuration", "releaseRuntimeClasspath", "--quiet"],
    { cwd: join(root, "apps/phone/android"), encoding: "utf8", maxBuffer: 1 << 26 },
  );
  // `a:b:1 -> 2` takes 2. A line that ends in (c) only names a version.
  const libraries = new Set(
    [...tree.matchAll(/^[ |+\\-]+([\w.-]+):([\w.-]+)(?::([\w.-]+))?(?: -> ([\w.-]+))?(?! \(c\))(?: \(\*\))?$/gm)].map(
      ([, group, name, asked, taken]) => [group, name, taken ?? asked].join(" "),
    ),
  );
  if (libraries.size < 20) throw new Error("Gradle named too few libraries.");
  const made: Made[] = [];
  for (const one of libraries) {
    const [group, name, version] = one.split(" ") as [string, string, string];
    const { from, pom } = await pomOf(group, name, version);
    const says = await licenseOf(pom);
    if (!/apache/i.test(says)) throw new Error(`${group}:${name} says "${says}". Add that license's words.`);
    made.push({ name: `${group}:${name}`, version, license: "Apache-2.0", from, texts: [apache] });
  }
  const capacitor = packageIn(join(root, "apps/phone/node_modules/@capacitor/android"), "@capacitor/android");
  const heading = `Code and fonts other people made that are inside Ruken's Android app.\n${phoneLine()}`;
  return licenseFile(heading, [...fonts(), capacitor, ...made]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv[2];
  if (only !== "phone") writeFileSync(join(root, "static/licenses-computer.txt"), computerLicenses());
  if (only !== "computer") writeFileSync(join(root, "static/licenses-phone.txt"), await phoneLicenses());
}
