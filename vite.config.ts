import cloudflareAdapter from "@sveltejs/adapter-cloudflare";
import { sveltekit } from "@sveltejs/kit/vite";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";
import { siteLicenses } from "./scripts/licenses.ts";

// The app's version is the commit it is built from: every error report names it as its release (spec slice 1,
// criterion 10), and SvelteKit uses it to notice a new deploy. Inside a CI job container git may refuse a checkout
// another user owns, so GitHub's own note of the commit stands in.
function commit(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return process.env.GITHUB_SHA ?? "unknown";
  }
}

export default defineConfig({
  // `relative` is off because the server's answer to a move names the next page's styles, and the browser reads a relative
  // name from the page it is leaving: from a deeper address it asked for files that aren't there, and drew the page bare.
  plugins: [
    sveltekit({
      adapter: cloudflareAdapter(),
      router: { resolution: "server" },
      paths: { relative: false },
      // Every style a page starts with travels in the page. As files there were 35 to 80 of them, and nothing was drawn until each
      // had come: 1.6 seconds on a slow phone, and 0.4 this way.
      inlineStyleThreshold: 40_000,
      version: { name: commit() },
      // A page runs its own scripts and no other. Each answer has a new number, and only a script that carries it runs. hooks.server.ts
      // adds what goes by the Worker's settings (src/features/shell/page-policy.ts).
      csp: {
        mode: "nonce",
        directives: {
          "default-src": ["self"],
          "script-src": [
            "self",
            // Svelte writes this one line on a picture or a frame that the server drew, so its loading is noticed: `this.__e=event`.
            "unsafe-hashes",
            "sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I=",
            // Cloudflare's visitor counter.
            "https://static.cloudflareinsights.com",
          ],
          "style-src": ["self", "unsafe-inline"],
          "img-src": ["self", "data:", "blob:"],
          "media-src": ["self", "blob:"],
          "object-src": ["none"],
          "base-uri": ["self"],
          "form-action": ["self"],
          "frame-ancestors": ["none"],
        },
      },
    }),
    // What the Licenses page links to, made from what this build gives a browser.
    siteLicenses(),
  ],
  // A feature's `.browser.ts` only names what its pages may use. Said here, so a page downloads what it takes from one, not
  // all of it: the feed brought the search page along.
  build: { rolldownOptions: { treeshake: { moduleSideEffects: [{ test: /\.browser\.ts$/, sideEffects: false }] } } },
  // Every page brings the frame. These parts of it, and what they stand on, travel in one file, not in a dozen: each file adds
  // its own names and, for a card that is fetched later, a list of all that card needs. It takes about 9 KB off each first load,
  // and more off a page with many parts.
  // `hides` stays out: it brings Kit's own state along, read here before Kit knows its version, and then Try again takes every version
  // for a new one and loads the page anew (src/lib/ui/try-again.ts).
  environments: {
    client: {
      build: {
        rolldownOptions: {
          // A feature's own files do nothing by being read. So a page that takes one thing from a feature's front door leaves the
          // rest of it behind, with the words its rules answer in.
          treeshake: { moduleSideEffects: [{ test: /\/src\/features\/[^?]*\.ts$/, sideEffects: false }] },
          output: {
            codeSplitting: {
              groups: [
                {
                  name: "frame",
                  test: /\/src\/(?:lib\/ui\/(?:ahead|Later|SignInAskCard|GamepadHelpCard|Button|IconButton|LanguageButton|MessagePage|MenuBar|TopRow|Wordmark|ProgressBar|Switch|menu-first|HintRow|NoConnectionCard|held-clips|moves(?=\.ts))|features\/shell\/(?:LanguagePicker|PageMenu|connection|consent|own-link)|lib\/pad\/input-way|lib\/machines\/account)\./,
                },
              ],
            },
          },
        },
      },
    },
  },
  // Sentry reports errors only, never timings (free tier, and nothing more than the owner asked for). Without its own
  // build plugin, Sentry's browser timing code also reaches for SvelteKit 2's `$app/stores`, which SvelteKit 3 removed.
  define: { __SENTRY_TRACING__: false },
});
