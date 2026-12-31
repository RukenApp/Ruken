import { expect, it } from "bun:test";
import { scanFiles } from "../../../src/features/gamefiles/scan.ts";

const file = (path: string, text: string) => ({ path, bytes: new TextEncoder().encode(text) });
const answers = { playsOffline: true, connectHosts: ["cdn.test"] };

it("scans only the six text extensions and separates staff flags from unlisted hosts", () => {
  const result = scanFiles(
    [
      file("a.html", "https://CDN.TEST/x http://localhost:8080/a https://www.w3.org/"),
      file("b.HTM", "ws://Chat.test:8081/socket"),
      file("c.js", "navigator.serviceWorker . register('sw.js')"),
      file("d.mjs", "wss://CHAT.TEST:8081/"),
      file("e.css", "url(http://images.test/pic.png)"),
      file("f.json", '{"url":"https://other.test"}'),
      file("g.wasm", "https://hidden.test"),
    ],
    answers,
  );
  expect(result).toEqual({
    outsideHosts: ["cdn.test", "chat.test:8081", "images.test", "other.test"],
    unlistedHosts: ["chat.test:8081", "images.test", "other.test"],
    flags: ["unlisted_host", "offline_mismatch", "service_worker"],
    saidOffline: true,
  });
  for (const playsOffline of [false, null]) {
    expect(scanFiles([file("ok.js", "https://cdn.test")], { ...answers, playsOffline }).flags).toEqual([]);
  }
  expect(scanFiles([file("offline.js", "https://cdn.test")], answers).flags).toEqual(["offline_mismatch"]);
});

it("reads at most 5 MB per file and 50 MB per pull, without charging binary files", () => {
  const padded = new Uint8Array(5_000_000);
  const tail = file("tail.js", " https://beyond.test navigator.serviceWorker.register('sw')");
  const large = { path: "a.js", bytes: new Uint8Array(padded.length + tail.bytes.length) };
  large.bytes.set(tail.bytes, padded.length);
  const block = { path: "block.js", bytes: padded };
  expect(scanFiles([block, { ...large, path: "a.png" }], answers).flags).toEqual([]);
  for (const files of [[large], Array(10).fill(block), [...Array(10).fill(block), tail]]) {
    expect(scanFiles(files, answers)).toMatchObject({ flags: ["scan_incomplete"], outsideHosts: [] });
  }
});

it("lets the kit's own address through, and no other address like it", () => {
  const flags = (text: string) => scanFiles([file("index.html", text)], { playsOffline: true, connectHosts: [] }).flags;
  const line = (address: string) => `<script src="${address}"></script>`;
  const kit = "https://ruken.io/kit.js";
  for (const text of [
    line(kit),
    `<script src='${kit}'></script>`,
    `<script src=${kit}></script>`,
    `<script src=${kit} defer></script>`,
    `<!-- ${kit} -->`,
    `load(\`${kit}\`)`,
  ])
    expect(flags(text)).toEqual([]);
  for (const address of [
    "http://ruken.io/kit.js",
    "wss://ruken.io/kit.js",
    "https://ruken.io",
    "https://ruken.io/",
    "https://ruken.io/api/kit.js",
    kit + "?a=1",
    kit + "#a",
    kit + "/more",
    kit + "on",
    kit + "\\x2fmore",
    kit + "&#47;more",
    "https://ruken.io/KIT.js",
    "https://ruken.io:8443/kit.js",
    "https://www.ruken.io/kit.js",
    "https://ruken.io.example/kit.js",
    "https://ruken.io@example.com/kit.js",
  ]) {
    expect(flags(line(address)), address).toEqual(["unlisted_host", "offline_mismatch"]);
    expect(flags(line(kit) + line(address)), address).toEqual(["unlisted_host", "offline_mismatch"]);
  }
  // A browser takes the line break out of each of these and asks for another address.
  for (const text of [
    line(kit + "\n?a=1"),
    line(kit + " ?a=1"),
    line(" " + kit + "\n?a=1"),
    line("\n" + kit + "\t/more"),
    line(kit + "'?a=1"),
    line(kit + "<?a=1"),
    line(kit + ">?a=1"),
    line(kit + "\x60?a=1"),
    `<script src='${kit}"?a=1'></script>`,
    `<script src='${kit}\n?a=1'></script>`,
    `<script src=${kit}"?a=1></script>`,
    `<script src=${kit}'></script>`,
    `<script src=${kit}<a></script>`,
  ])
    expect(flags(text), text).toEqual(["unlisted_host", "offline_mismatch"]);
});

it("doesn't take the names a drawing program puts on a picture for websites", () => {
  const svg = (more = "") =>
    scanFiles(
      [
        file(
          "a.svg",
          `<svg xmlns="http://www.w3.org/2000/svg" xmlns:cc='http://creativecommons.org/ns#' xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape">${more}</svg>`,
        ),
      ],
      { playsOffline: true, connectHosts: [] },
    ).outsideHosts;
  expect(svg()).toEqual([]);
  expect(svg(`<image href="https://elsewhere.test/a.png"/>`)).toEqual(["elsewhere.test"]);
});

it("reads pictures and app files that hold code, and says when code came packed", () => {
  const flags = (path: string, text: string) =>
    scanFiles([file(path, text)], { playsOffline: false, connectHosts: [] }).flags;
  for (const path of ["a.svg", "site.webmanifest"])
    expect(flags(path, '"https://bad.example/x"')).toEqual(["unlisted_host"]);
  for (const path of ["main.js.br", "Build/game.framework.js.gz", "index.html.gz"])
    expect(flags(path, "x"), path).toEqual(["scan_incomplete"]);
  for (const path of ["game.wasm.br", "game.data.gz"]) expect(flags(path, "x"), path).toEqual([]);
});

it("finds an address that leaves out https:, and takes a note for a note", () => {
  const hosts = (text: string) =>
    scanFiles([file("a.js", text)], { playsOffline: false, connectHosts: [] }).outsideHosts;
  for (const text of [
    'fetch("//bad.example/x")',
    "'//bad.example'",
    "url(//bad.example/a.png)",
    "`//bad.example:8443/`",
  ])
    expect(hosts(text).join(), text).toStartWith("bad.example");
  for (const text of ["a(); // see readme.md", "//bad.example", '"//comment"', 'x = "//" + y', "/*//a.b*/"])
    expect(hosts(text), text).toEqual([]);
});
