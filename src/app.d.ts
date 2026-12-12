// The types SvelteKit gives every request. The Worker's bindings are read only by the composition root
// (src/lib/server/root.ts), which says which it expects.
import type { Root } from "./lib/server/root.ts";

declare global {
  namespace App {
    interface Locals {
      /** What this request can ask of the outside world (the composition root). */
      root: Root;
    }
  }
}

export {};
