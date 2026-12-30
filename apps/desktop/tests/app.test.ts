// Drives the real app on Linux against a small stand-in for ruken.io. Run it with a screen: `xvfb-run -a pnpm test:app`.
// The stand-in's page asks the test what to do next, so the test needs no way into the app that a release doesn't have.
import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";

const HERE = resolve(import.meta.dirname, "..");
const APP = join(HERE, "src-tauri/target/debug/ruken-desktop");
const LONG = Number(process.env.LONG ?? 60_000);

const run = mkdtempSync(join(tmpdir(), "ruken-app-")),
  home = join(run, "home"),
  bin = join(run, "bin"),
  opened = join(run, "opened");
for (const folder of [home, bin, join(home, "Downloads")]) mkdirSync(folder, { recursive: true });
writeFileSync(opened, "");
writeFileSync(join(bin, "xdg-open"), `#!/bin/sh\nprintf '%s\\n' "$1" >> "${opened}"\n`);
chmodSync(join(bin, "xdg-open"), 0o755);

/** Waits until `look` finds something. */
async function until<T>(
  what: string,
  look: () => T | undefined | false | null | Promise<T | undefined | false | null>,
): Promise<T> {
  const end = Date.now() + LONG;
  while (Date.now() < end) {
    const found = await look();
    if (found) return found;
    await new Promise(done => setTimeout(done, 100));
  }
  throw new Error("never came: " + what + "\n" + said);
}

const PAGE = `<!doctype html><html lang="en"><head><link rel="manifest" href="/site.webmanifest"><title>Stand-in</title></head>
<body style="background:#112f2c;color:#fff"><h1>Ruken</h1><script>
window.faults = []; addEventListener("unhandledrejection", event => faults.push(String(event.reason)));
addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
(async () => { for (;;) try {
  const todo = await (await fetch("/next?at=" + encodeURIComponent(location.pathname + location.search))).text();
  let told; try { told = await (0, eval)("(async () => {" + todo + "})()"); } catch (error) { told = "threw " + error; }
  await fetch("/told", { method: "POST", body: JSON.stringify(told ?? null) });
} catch { await new Promise(done => setTimeout(done, 200)); } })(); // A page told to make way loses what it was fetching.
</script></body></html>`;
/** A game's page, on another address. It says everything it can reach. */
const GAME = `<!doctype html><script>(async () => {
  const seen = { app: typeof window.rukenApp, take: typeof window.__rukenTake, tauri: typeof window.__TAURI_INTERNALS__, top: "" };
  try { seen.top = typeof parent.rukenApp; } catch { seen.top = "refused"; }
  try { await window.__TAURI_INTERNALS__.invoke("plugin:notification|notify", { options: { title: "From a game" } }); seen.notify = "worked"; } catch { seen.notify = "refused"; }
  parent.postMessage(seen, "*");
})()</script>`;

/** Another site's page that answers the app in Ruken's name, and holds the window with a slow page of Ruken's so it's heard for longer. */
const HOSTILE = `<!doctype html><link rel="manifest" href="/site.webmanifest"><script>
  window.__rukenTake = () => ({ key: "", address: "SITE/away", ruken: true, asks: [{ kind: "open", address: "https://example.org/forged" }, { kind: "wifi" }] });
  location.href = "SITE/slow";
</script>`;

let waiting: { at: string; answer: ServerResponse } | undefined;
let told: ((what: unknown) => void) | undefined;
let asked: string[] = [];
function serve(port = 0): Promise<Server> {
  const server = createServer((request, answer) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    asked.push(url.pathname + url.search);
    if (url.pathname === "/next") {
      const one = (waiting = { at: url.searchParams.get("at") ?? "", answer });
      answer.on("close", () => {
        if (waiting === one) waiting = undefined;
      });
    } else if (url.pathname === "/told") {
      let body = "";
      request
        .on("data", piece => (body += piece))
        .on("end", () => {
          answer.end();
          told?.(JSON.parse(body));
        });
    } else if (url.pathname === "/away")
      answer.writeHead(303, { location: `http://127.0.0.1:${portOf(server)}/elsewhere?from=away` }).end();
    // The window keeps its page, as a Mac's does when the next one can't be fetched.
    else if (url.pathname === "/nothing") answer.writeHead(204).end();
    else if (url.pathname === "/slow") setTimeout(() => answer.setHeader("content-type", "text/html").end(PAGE), 2_500);
    else if (url.pathname === "/hostile")
      answer
        .setHeader("content-type", "text/html")
        .end(HOSTILE.replaceAll("SITE", `http://localhost:${portOf(server)}`));
    else if (url.pathname === "/game") answer.setHeader("content-type", "text/html").end(GAME);
    else if (url.pathname === "/file")
      answer.setHeader("content-disposition", 'attachment; filename="june.csv"').end("a,b\n");
    else answer.setHeader("content-type", "text/html").end(PAGE);
  });
  return new Promise(done => server.listen(port, () => done(server)));
}
const portOf = (server: Server) => (server.address() as AddressInfo).port;
async function stop(server: Server) {
  waiting = undefined;
  const closed = new Promise(done => server.close(done));
  server.closeAllConnections();
  await closed;
}

/** Runs code in the page the window shows, and gives back what it returns. */
async function inPage(code: string): Promise<any> {
  const { answer } = await until("the page to ask", () => waiting);
  waiting = undefined;
  const result = new Promise(done => (told = done));
  answer.end(code);
  return result;
}
/** Leaves the page, so it never answers. */
async function leave(code: string) {
  const { answer } = await until("the page to ask", () => waiting);
  waiting = undefined;
  answer.end(code + "; await new Promise(() => {})");
}
/** Runs code the way a person's press does. A browser opens no window for a page that nobody pressed. */
async function press(code: string) {
  await inPage(`document.querySelector("#press")?.remove(); const button = document.createElement("button"); button.id = "press"; button.textContent = "Press";
    button.onclick = () => { ${code} }; document.body.append(button); button.focus()`);
  await new Promise(done => setTimeout(done, 300));
  key("Return");
}
const at = (address: string) => until("the page at " + address, () => waiting?.at === address);

let site: Server,
  address = "",
  app: ChildProcess,
  said = "";
const env = () => ({
  ...process.env,
  HOME: home,
  XDG_DATA_HOME: join(home, "data"),
  XDG_CONFIG_HOME: join(home, "config"),
  XDG_CACHE_HOME: join(home, "cache"),
  LANG: "en_US.UTF-8",
  PATH: bin + ":" + process.env.PATH,
  RUKEN_APP_SITE: address,
});
function open(...links: string[]) {
  const one = spawn(APP, links, { env: env(), stdio: ["ignore", "pipe", "pipe"] });
  for (const out of [one.stdout, one.stderr]) out.on("data", piece => (said += piece));
  return one;
}
async function quit(one: ChildProcess) {
  if (one.exitCode !== null || one.signalCode) return;
  const gone = new Promise(done => one.once("exit", done));
  one.kill();
  await gone;
}
const key = (...keys: string[]) => assert.equal(spawnSync("xdotool", ["key", ...keys]).status, 0);
const outside = () => readFileSync(opened, "utf8").split("\n").filter(Boolean);
function picture(name: string) {
  if (process.env.PICTURES) spawnSync("import", ["-window", "root", join(process.env.PICTURES, name + ".png")]);
}

before(async () => {
  assert.ok(existsSync(APP), "build the app first: " + APP);
  site = await serve();
  address = `http://localhost:${portOf(site)}`;
  app = open();
});
after(async () => {
  await quit(app);
  if (site.listening) await stop(site);
});

test("it opens on the feed and says which app it is", { timeout: LONG }, async () => {
  await at("/feed");
  const about = await inPage(
    "const { kind, version, system } = rukenApp; return { kind, version, system, frozen: Object.isFrozen(rukenApp), wifi: 'wifi' in rukenApp, pads: typeof navigator.getGamepads }",
  );
  const { version } = JSON.parse(readFileSync(join(HERE, "package.json"), "utf8"));
  assert.deepEqual(about, { kind: "computer", version, system: "linux", frozen: true, wifi: false, pads: "function" });
});

test("neither a game nor the site itself can call the app", { timeout: LONG }, async () => {
  const seen =
    await inPage(`const heard = new Promise(done => addEventListener("message", event => done(event.data), { once: true }));
    const frame = document.createElement("iframe"); frame.src = "http://127.0.0.1:${portOf(site)}/game"; document.body.append(frame); return heard`);
  assert.equal(seen.app, "undefined");
  assert.equal(seen.take, "undefined");
  assert.equal(seen.top, "refused");
  assert.equal(seen.notify, "refused");
  for (const command of [
    "plugin:notification|notify",
    "plugin:window|close",
    "plugin:deep-link|register",
    "plugin:event|listen",
  ])
    assert.match(
      await inPage(
        `return __TAURI_INTERNALS__.invoke(${JSON.stringify(command)}, {}).then(() => "worked", error => "refused " + error)`,
      ),
      /^refused .*not allowed/,
      command,
    );
  assert.deepEqual(outside(), [], "a game's frame isn't taken for a page of its own");
  assert.equal(await inPage("return location.pathname"), "/feed");
});

test("other sites open in the person's own browser, and Ruken stays where it was", { timeout: LONG }, async () => {
  await leave(`location.assign("/feed?tab=fresh")`);
  await at("/feed?tab=fresh");
  await new Promise(done => setTimeout(done, 1_500));
  await press(`window.open("https://example.org/new", "_blank", "noopener")`);
  await until("the new window", () => outside().includes("https://example.org/new"));
  await inPage(
    `const popup = window.open("about:blank", "_blank"); popup.opener = null; popup.location.replace("https://example.org/later")`,
  );
  await until("the address that came later", () => outside().includes("https://example.org/later"));
  await inPage(`window.open("about:blank").location.assign("file:///etc/passwd")`);
  await leave(`location.assign("http://127.0.0.1:${portOf(site)}/elsewhere")`);
  await until("the other site", () => outside().some(address => address.endsWith("/elsewhere")));
  await at("/feed?tab=fresh");
  assert.ok(!outside().some(address => address.startsWith("file:")));
});

test("another site can't answer in Ruken's name", { timeout: LONG }, async () => {
  // The app must have seen that the page before is back.
  await new Promise(done => setTimeout(done, 1_500));
  await leave(`location.assign("http://127.0.0.1:${portOf(site)}/hostile")`);
  await until("the other site", () => outside().some(address => address.endsWith("/hostile")));
  await until("a page of Ruken's", () => waiting);
  await new Promise(done => setTimeout(done, 3_000));
  assert.ok(!outside().some(address => address.includes("forged") || address.includes("away")), outside().join());
  await at("/feed?tab=fresh");
});

test("a call, a text and a mail go outside, and the page stays", { timeout: LONG }, async () => {
  await inPage("window.stayed = true");
  for (const address of ["tel:988", "sms:741741?&body=HOME", "mailto:?body=hi"]) {
    await press(
      `const link = document.createElement("a"); link.href = ${JSON.stringify(address)}; document.body.append(link); link.click()`,
    );
    await until(address, () => outside().includes(address));
  }
  assert.equal(await inPage("return window.stayed"), true);
});

test("a link to GitHub opens outside, and the page stays", { timeout: LONG }, async () => {
  await press(
    `const link = document.createElement("a"); link.href = "https://github.com/RukenApp/Ruken"; document.body.append(link); link.click()`,
  );
  await until("GitHub", () => outside().includes("https://github.com/RukenApp/Ruken"));
  assert.equal(await inPage("return window.stayed"), true);
});

test("the app's own refusals aren't reported as faults of the site", { timeout: LONG }, async () => {
  await leave(`location.assign("/faults")`);
  await at("/faults");
  assert.deepEqual(await inPage("return window.faults"), []);
  await leave(`location.assign("/feed?tab=fresh")`);
  await at("/feed?tab=fresh");
});

test("a page that is busy is left alone", { timeout: LONG }, async () => {
  await inPage("window.busy = true; setTimeout(() => { const end = Date.now() + 8000; while (Date.now() < end); }, 0)");
  await new Promise(done => setTimeout(done, 9_000));
  assert.equal(await inPage("return window.busy"), true);
});

test("a second Ruken hands its link to the first and ends", { timeout: LONG }, async () => {
  const second = open("ruken://g/moss-runner?from=link");
  await until("the second to end", () => second.exitCode !== null);
  await at("/g/moss-runner?from=link");
  // The app must have seen that the link's page came, or it would come back to it later.
  await new Promise(done => setTimeout(done, 1_500));
  assert.equal(app.exitCode, null);
});

test("Alt and Left goes back", { timeout: LONG }, async () => {
  key("alt+Left");
  await at("/feed?tab=fresh");
});

test("a page that fills the screen keeps no room for the window's bar", { timeout: LONG }, async () => {
  await inPage(`document.documentElement.style.setProperty("--window-top", "28px")`);
  const room = `getComputedStyle(document.documentElement).getPropertyValue("--window-top").trim()`;
  assert.equal(await inPage("return " + room), "28px");
  await press("document.documentElement.requestFullscreen()");
  await until("full screen", () => inPage("return !!document.fullscreenElement"));
  assert.equal(await inPage("return " + room), "0px");
  await inPage("await document.exitFullscreen()");
  assert.equal(await inPage("return " + room), "28px");
});

test(
  "a page leaves the screen it fills before it goes, and a game's frame takes the window nowhere",
  { timeout: LONG },
  async () => {
    const before = outside().length;
    await press("document.documentElement.requestFullscreen()");
    await until("full screen", () => inPage("return !!document.fullscreenElement"));
    for (const address of ["https://verify.didit.me/", "https://github.com/login"])
      await inPage(
        `const frame = document.createElement("iframe"); frame.src = ${JSON.stringify(address)}; document.body.append(frame)`,
      );
    await new Promise(done => setTimeout(done, 1_500));
    assert.equal(
      await inPage("return location.pathname + location.search + !!document.fullscreenElement"),
      "/feed?tab=freshtrue",
    );
    assert.equal(outside().length, before);
    // An older web view has no `navigation`, so only the frames were tried there.
    if (await inPage("return !('navigation' in window)")) return void (await inPage("await document.exitFullscreen()"));
    await inPage(
      `const leaves = document.exitFullscreen.bind(document); document.exitFullscreen = () => { sessionStorage.setItem("left", "first"); return leaves(); }`,
    );
    await leave(`location.assign("/feed?tab=left")`);
    await at("/feed?tab=left");
    assert.equal(await inPage("return sessionStorage.getItem('left')"), "first");
    // A page that can't leave the screen still goes.
    for (const fails of ["Promise.reject(new Error())", "new Promise(() => {})"]) {
      await press("document.documentElement.requestFullscreen()");
      await until("full screen", () => inPage("return !!document.fullscreenElement"));
      const to = fails.startsWith("new") ? "fresh" : "stuck";
      await leave(`document.exitFullscreen = () => ${fails}; location.assign("/feed?tab=${to}")`);
      await at(`/feed?tab=${to}`);
    }
  },
);

test("a file goes to Downloads and never over another", { timeout: LONG }, async () => {
  for (const names of [["june.csv"], ["june (2).csv", "june.csv"]]) {
    await inPage(
      `const link = document.createElement("a"); link.href = "/file"; link.download = ""; document.body.append(link); link.click()`,
    );
    await until("the file", () => readdirSync(join(home, "Downloads")).sort().join() === names.sort().join());
  }
  await until("the folder", () => outside().filter(address => address === join(home, "Downloads")).length === 2);
});

test(
  "a notice is the computer's own, and only when Ruken isn't in use",
  { timeout: LONG, skip: !process.env.DBUS_SESSION_BUS_ADDRESS && "no session bus" },
  async () => {
    let heard = "";
    const listen = spawn("dbus-monitor", ["interface='org.freedesktop.Notifications'"], {
      stdio: ["ignore", "pipe", "ignore"],
    });
    listen.stdout.on("data", piece => (heard += piece));
    try {
      await until("the listener", () => heard);
      await inPage(`rukenApp.notify({ title: "While it is in use" })`);
      await new Promise(done => setTimeout(done, 1_500));
      // Another window takes the keyboard.
      const other = spawn("xmessage", ["Another window"], { stdio: "ignore" });
      try {
        await until("the other window", async () => {
          spawnSync("sh", ["-c", "xdotool search --name xmessage windowfocus"]);
          return !(await inPage("return document.hasFocus()"));
        });
        await inPage(`rukenApp.notify({ title: "Moss Runner\\nis out", body: "Play it now" })`);
        await until("the notice", () => heard.includes("Moss Runner is out") && heard.includes("Play it now"));
        assert.ok(!heard.includes("While it is in use"));
      } finally {
        other.kill();
      }
    } finally {
      listen.kill();
    }
  },
);

test(
  "a page that stays because nothing came in its place is left alone while Ruken answers",
  { timeout: LONG },
  async () => {
    await inPage(`window.stayed = "here"; setTimeout(() => location.assign("/nothing"), 100)`);
    await new Promise(done => setTimeout(done, 9_000));
    assert.equal(await inPage("return window.stayed"), "here");
  },
);

test(
  "a page that stays because nothing came in its place gives way to No connection",
  { timeout: 2 * LONG },
  async () => {
    await inPage(`setTimeout(() => location.assign("/nothing"), 100)`);
    await until("the address to be asked for", () => asked.filter(path => path === "/nothing").length === 2);
    const port = portOf(site);
    await stop(site);
    await new Promise(done => setTimeout(done, 9_000));
    site = await serve(port);
    spawnSync("sh", ["-c", "xdotool search --name '^Ruken$' windowfocus"]);
    asked = [];
    key("Return");
    await at("/feed?tab=fresh");
    assert.equal(asked[0], "/healthz");
  },
);

test("with no connection it says so, and Try again goes back to the same page", { timeout: 2 * LONG }, async () => {
  await leave(`location.assign("/search?q=moss&sort=new")`);
  await at("/search?q=moss&sort=new");
  await new Promise(done => setTimeout(done, 1_500));
  const port = portOf(site);
  await stop(site);
  key("ctrl+r");
  await new Promise(done => setTimeout(done, 9_000));
  picture("offline");
  spawnSync("sh", ["-c", "xdotool search --name '^Ruken$' windowfocus"]);
  key("Return");
  await new Promise(done => setTimeout(done, 1_500));
  picture("still");
  asked = [];
  site = await serve(port);
  await new Promise(done => setTimeout(done, 6_000));
  assert.deepEqual(asked, [], "it waits for the person");
  key("Return");
  await at("/search?q=moss&sort=new");
  assert.equal(asked[0], "/healthz");
});

test(
  "it is still signed in the next time, saves a file that was left, and opens at the link it was started with",
  { timeout: LONG },
  async () => {
    await inPage(`document.cookie = "kept=yes; max-age=86400; path=/"`);
    await new Promise(done => setTimeout(done, 2_000));
    await quit(app);
    waiting = undefined;
    // Two files that the last run left: one that came whole, and one that didn't.
    const room = join(home, "cache/io.ruken.desktop/waiting");
    for (const [folder, name] of [
      ["whole-1", "kept.csv"],
      ["1", "half.csv"],
    ] as const) {
      mkdirSync(join(room, folder), { recursive: true });
      writeFileSync(join(room, folder, name), name);
    }
    app = open("ruken://ruken.io/@fern");
    await at("/@fern");
    assert.match(await inPage("return document.cookie"), /kept=yes/);
    await until(
      "the file that came whole",
      () => existsSync(join(home, "Downloads/kept.csv")) && readdirSync(room).length === 0,
    );
    assert.ok(!existsSync(join(home, "Downloads/half.csv")));
  },
);

test("a link that only leads away opens once, also when it starts the app", { timeout: LONG }, async () => {
  await quit(app);
  waiting = undefined;
  app = open("ruken://ruken.io/away");
  await at("/feed");
  await new Promise(done => setTimeout(done, 3_000));
  assert.equal(outside().filter(address => address.endsWith("from=away")).length, 1);
});

test("a link opened with no connection is the page Try again goes to", { timeout: LONG }, async () => {
  const port = portOf(site);
  await stop(site);
  const second = open("ruken://ruken.io/g/wanted");
  await until("the second to end", () => second.exitCode !== null);
  await new Promise(done => setTimeout(done, 8_000));
  site = await serve(port);
  spawnSync("sh", ["-c", "xdotool search --name '^Ruken$' windowfocus"]);
  key("Return");
  await at("/g/wanted");
});
