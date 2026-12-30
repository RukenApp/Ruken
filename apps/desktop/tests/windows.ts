// Installs the Windows installer as a person would, opens the app on ruken.io and drives it through WebView2's own debugging port, which only
// this run asks for. It signs in to nothing. Run it on Windows, after `pnpm build --bundles nsis`.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const HERE = resolve(import.meta.dirname, ".."),
  PORT = 9333,
  SITE = "https://ruken.io";
const bundle = join(HERE, "src-tauri/target/release/bundle/nsis"),
  pictures = join(HERE, "windows-pictures");
mkdirSync(pictures, { recursive: true });

async function until<T>(what: string, look: () => Promise<T | false | null | undefined>, long = 60_000): Promise<T> {
  const end = Date.now() + long;
  let last: unknown;
  while (Date.now() < end) {
    try {
      const found = await look();
      if (found) return found;
    } catch (error) {
      last = error;
    }
    await new Promise(done => setTimeout(done, 250));
  }
  throw new Error(`never came: ${what} (${String(last)})`);
}

const installer = readdirSync(bundle).find(name => name.endsWith(".exe"));
assert(installer, "no installer was built");
const installed = spawnSync(join(bundle, installer), ["/S"], { stdio: "inherit" });
assert.equal(installed.status, 0, "the installer said no");
const app = join(process.env.LOCALAPPDATA!, "Ruken/ruken-desktop.exe");
assert(existsSync(app), "the app isn't where the installer puts it");
console.log("installed", app);

// WebView2 reads its arguments from here too, and an app started by an administrator, as on GitHub, may not take them from the environment.
const ARGUMENTS = `--remote-debugging-port=${PORT} --autoplay-policy=no-user-gesture-required`;
const policy = spawnSync(
  "reg",
  [
    "add",
    "HKLM\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments",
    "/v",
    "ruken-desktop.exe",
    "/t",
    "REG_SZ",
    "/d",
    ARGUMENTS,
    "/f",
  ],
  { stdio: "inherit" },
);
assert.equal(policy.status, 0);

const start = (...args: string[]) =>
  spawn(app, args, {
    stdio: "inherit",
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: ARGUMENTS },
  });
interface Target {
  type: string;
  url: string;
  webSocketDebuggerUrl: string;
}
const pageOf = async () =>
  ((await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()) as Target[]).find(target => target.type === "page");

/** One question to the page over the debugging port. */
async function ask(method: string, params: object = {}) {
  const page = await until("the app's page", pageOf);
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  try {
    await new Promise((done, fail) => {
      socket.onopen = done;
      socket.onerror = fail;
    });
    const answer = new Promise<{ result?: Record<string, unknown>; error?: unknown }>((done, fail) => {
      socket.onmessage = ({ data }) => {
        const said = JSON.parse(String(data));
        if (said.id === 1) done(said);
      };
      setTimeout(() => fail(new Error("no answer: " + method)), 15_000);
    });
    socket.send(JSON.stringify({ id: 1, method, params }));
    const said = await answer;
    if (said.error) throw new Error(JSON.stringify(said.error));
    return said.result!;
  } finally {
    socket.close();
  }
}
const run = async (expression: string) =>
  (
    (await ask("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result as {
      value: unknown;
    }
  ).value;
async function picture(name: string) {
  writeFileSync(
    join(pictures, name + ".png"),
    Buffer.from((await ask("Page.captureScreenshot", { format: "png" })).data as string, "base64"),
  );
  screen(name);
}
/** The whole screen, with the window's own frame. */
function screen(name: string) {
  spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${join(pictures, name + "-screen.png")}')`,
    ],
    { stdio: "inherit" },
  );
}
const at = (path: string) =>
  until(
    "the page " + path,
    async () => (await run("location.pathname")) === path && (await run("document.readyState")) === "complete",
  );

const first = start();
let ended = false;
first.on("exit", () => (ended = true));
try {
  await until(
    "ruken.io",
    async () => String(await run("location.origin")) === SITE && (await run("document.readyState")) === "complete",
  );
  const told = await run(
    "JSON.stringify({ kind: window.rukenApp?.kind, system: window.rukenApp?.system, version: window.rukenApp?.version })",
  );
  console.log("the site is told", told);
  assert.deepEqual(
    { kind: "computer", system: "windows" },
    (({ kind, system }) => ({ kind, system }))(JSON.parse(String(told))),
  );
  assert.equal(
    await run(
      "typeof window.__TAURI_INTERNALS__?.invoke === 'function' ? window.__TAURI_INTERNALS__.invoke('plugin:notification|notify', { options: { title: 'x' } }).then(() => 'worked', () => 'refused') : 'refused'",
    ),
    "refused",
  );

  await run("location.assign('/feed')");
  await at("/feed");
  await until(
    "a clip that plays",
    async () =>
      await run("[...document.querySelectorAll('video')].some(video => !video.paused && video.currentTime > 0.5)"),
  );
  await picture("feed");

  await run("location.assign('/how-we-choose')");
  await at("/how-we-choose");
  await run("history.back()");
  await at("/feed");

  // A Ruken link opens in the app that is already open, and the second one ends.
  const second = start("ruken://ruken.io/search");
  let isOver = false;
  second.on("exit", () => (isOver = true));
  await at("/search");
  await until("the second app to end", async () => isOver);
  assert.equal(ended, false, "the first app ended");
  await picture("search");

  // A file goes to Downloads, and a second one never over the first. Windows picks the second name itself, "robots (1).txt".
  const downloads = join(process.env.USERPROFILE!, "Downloads");
  for (const count of [1, 2]) {
    // A real press at the page's edge first: the web view asks before a page that nobody touched downloads a second file.
    for (const type of ["mousePressed", "mouseReleased"])
      await ask("Input.dispatchMouseEvent", { type, x: 5, y: 300, button: "left", clickCount: 1 });
    await run(
      `(() => { const link = document.createElement("a"); link.href = "/robots.txt"; link.download = ""; document.body.append(link); link.click(); })()`,
    );
    await until(`file ${count} in Downloads`, async () => {
      const files = readdirSync(downloads).filter(name => name.startsWith("robots"));
      return (
        files.length === count &&
        files.includes("robots.txt") &&
        files.every(name => statSync(join(downloads, name)).size > 0)
      );
    });
  }
  assert.equal(await run("location.pathname"), "/search", "the page went away with the download");

  const key = spawnSync("reg", ["query", "HKCU\\Software\\Classes\\ruken\\shell\\open\\command", "/ve"], {
    encoding: "utf8",
  });
  assert.match(key.stdout, /ruken-desktop\.exe/i, "Windows doesn't know ruken:// links");
  console.log("all of it works");
} catch (error) {
  screen("failed");
  spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      "Get-CimInstance Win32_Process | Where-Object Name -match 'ruken|webview' | Select-Object Name,CommandLine | Format-List",
    ],
    { stdio: "inherit" },
  );
  throw error;
} finally {
  if (!ended) spawnSync("taskkill", ["/pid", String(first.pid), "/t", "/f"]);
}
