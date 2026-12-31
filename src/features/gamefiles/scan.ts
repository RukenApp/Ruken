export type Flag = "unlisted_host" | "offline_mismatch" | "service_worker" | "scan_incomplete";
type Answers = { connectHosts: readonly string[]; playsOffline: boolean | null };
type Source = { path: string; bytes: Uint8Array };

// The one outside address every maker is asked to add. Browsers drop line breaks and outer spaces from an address, so a
// quoted one must end at the quote that opened it. Without quotes it ends at a space or with its tag.
const KIT = "https://ruken.io/kit.js";
function isKit(text: string, at: number) {
  if (!text.startsWith(KIT, at)) return false;
  const before = text.slice(0, at).trimEnd().slice(-1);
  const after = text.charAt(at + KIT.length);
  return /["'\x60]/.test(before) ? after === before : /[\s>]/.test(after);
}

/** A whole address, or one that leaves out `https:` and stands right behind a quote or a bracket. A `//` anywhere else is most often a note. */
const ADDRESS =
  /(?:https?|wss?):\/\/[^\s/"'\x60<>?#(),;\\]+|["'\x60(]\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?=[/"'\x60)?#])/gi;
const FILE_LIMIT = 5_000_000;
const TOTAL_LIMIT = 50_000_000;

/** What a scan found, held against what the maker says about the game now. The flags about the files themselves stay. */
export function flagsOf(
  found: { outsideHosts: string[]; flags: readonly string[] },
  { connectHosts, playsOffline }: Answers,
) {
  const { outsideHosts } = found,
    listed = new Set(connectHosts.map(host => host.toLowerCase()));
  const unlistedHosts = outsideHosts.filter(host => !listed.has(host));
  const flags: Flag[] = [];
  if (unlistedHosts.length) flags.push("unlisted_host");
  if (playsOffline && outsideHosts.length) flags.push("offline_mismatch");
  for (const flag of ["service_worker", "scan_incomplete"] as const) if (found.flags.includes(flag)) flags.push(flag);
  return { outsideHosts, unlistedHosts, flags, saidOffline: playsOffline };
}

// Feed one file at a time so neither the text nor the archive has to survive the scan.
export function fileScanner({ connectHosts, playsOffline }: Answers) {
  const hosts = new Set<string>();
  let remaining = TOTAL_LIMIT;
  let incomplete = false;
  let worker = false;
  return {
    start(path: string, size: number) {
      // Packed code runs like any other, and nobody read it.
      if (/\.(?:html?|m?js|css|json|svg)\.(?:br|gz)$/i.test(path)) incomplete = true;
      if (!/\.(?:html?|m?js|css|json|svg|webmanifest)$/i.test(path)) return;
      const limit = Math.min(remaining, FILE_LIMIT, size);
      remaining -= limit;
      if (limit < size || remaining === 0) incomplete = true;
      if (!limit) return;
      const decoder = new TextDecoder();
      let text = "";
      let left = limit;
      return {
        write(chunk: Uint8Array) {
          if (!left) return;
          const part = chunk.subarray(0, left);
          left -= part.length;
          text += decoder.decode(part, { stream: true });
        },
        finish() {
          text += decoder.decode();
          worker ||= /\bserviceWorker\s*\??\.\s*register\s*\(/.test(text);
          // What a drawing program writes at the top of a picture names its own format, and nothing is asked for there.
          if (/\.svg$/i.test(path)) text = text.replace(/\sxmlns(?::[\w.-]+)?\s*=\s*(?:"[^"]*"|'[^']*')/g, " ");
          for (const { 0: address, index } of text.matchAll(ADDRESS)) {
            if (isKit(text, index)) continue;
            const url = URL.parse(address.replace(/^["'\x60(]?\/\//, "https://"));
            if (!url || url.hostname === "localhost" || url.hostname === "www.w3.org") continue;
            hosts.add(url.host);
          }
        },
      };
    },
    result() {
      const flags: Flag[] = [];
      if (worker) flags.push("service_worker");
      if (incomplete) flags.push("scan_incomplete");
      return flagsOf({ outsideHosts: [...hosts].sort(), flags }, { connectHosts, playsOffline });
    },
  };
}

export function scanFiles(files: Iterable<Source>, answers: Answers) {
  const scan = fileScanner(answers);
  for (const { path, bytes } of files) {
    const file = scan.start(path, bytes.length);
    file?.write(bytes);
    file?.finish();
  }
  return scan.result();
}
