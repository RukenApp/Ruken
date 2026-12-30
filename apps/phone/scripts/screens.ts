// Writes www, the screens kept inside the app: the site's own colours, letters, icons and words go in, so they are kept
// once, in src/lib. Run by `pnpm sync` before Capacitor copies www into both apps.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { icons } from "../../../src/lib/ui/icons.ts";

const app = join(import.meta.dirname, "..");
const lib = join(app, "../../src/lib");

/** The No connection screen's words in one language, or null while that language has no file for them. */
async function wordsOf(language: string) {
  const [site, own] = await Promise.all(
    ["", "app/"].map(folder => import(join(lib, "words", folder, language + ".ts"))),
  );
  const { noConnection, common } = site.words;
  return { ...noConnection, again: common.tryAgain, network: own.words.openNetwork };
}

export async function screens(www = join(app, "www")) {
  rmSync(www, { recursive: true, force: true });
  mkdirSync(www);
  const languages = readdirSync(join(lib, "words/app"))
    .map(file => file.slice(0, -3))
    .filter(name => !["index", "shape"].includes(name));
  const words = Object.fromEntries(
    await Promise.all(languages.map(async language => [language, await wordsOf(language)])),
  );
  const fill: Record<string, string> = {
    nowifi: icons.nowifi,
    restart: icons.restart,
    words: JSON.stringify(words).replaceAll("<", "\\u003c"),
  };
  const page = readFileSync(join(app, "screens/offline.html"), "utf8").replace(
    /%(\w+)%/g,
    (whole, name: string) => fill[name] ?? whole,
  );
  writeFileSync(join(www, "offline.html"), page);
  cpSync(join(app, "screens/offline.js"), join(www, "offline.js"));
  for (const css of ["tokens.css", "letters.css"]) cpSync(join(lib, "ui", css), join(www, css));
  cpSync(join(lib, "ui/fonts"), join(www, "fonts"), { recursive: true });
  // Capacitor won't copy a folder that has no index.html, and on iPhone it quits at once when the page the app starts at
  // (`appStartPath`) isn't a file here too. Nothing opens either: the app starts at ruken.io.
  for (const unread of ["index.html", "feed"]) writeFileSync(join(www, unread), page);
}

if (import.meta.main) await screens();
