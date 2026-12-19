import { expect, it } from "bun:test";
import { scanFiles } from "../../../src/features/gamefiles/scan.ts";

const file = (path: string, text: string) => ({ path, bytes: new TextEncoder().encode(text) });
const answers = { playsOffline: true, connectHosts: ["cdn.test"] };

it("scans only the six text extensions and separates staff flags from unlisted hosts", () => {
  const result = scanFiles([
    file("a.html", "https://CDN.TEST/x http://localhost:8080/a https://www.w3.org/"),
    file("b.HTM", "ws://Chat.test:8081/socket"), file("c.js", "navigator.serviceWorker . register('sw.js')"),
    file("d.mjs", "wss://CHAT.TEST:8081/"), file("e.css", "url(http://images.test/pic.png)"),
    file("f.json", '{"url":"https://other.test"}'), file("g.wasm", "https://hidden.test"),
  ], answers);
  expect(result).toEqual({ outsideHosts: ["cdn.test", "chat.test:8081", "images.test", "other.test"],
    unlistedHosts: ["chat.test:8081", "images.test", "other.test"],
    flags: ["unlisted_host", "offline_mismatch", "service_worker"], saidOffline: true });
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
