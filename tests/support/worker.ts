// Bun shares module mocks across test files. Give every Worker test the same bindings.
import { mock } from "bun:test";
import { AsyncLocalStorage } from "node:async_hooks";

export const address = new AsyncLocalStorage<string>();

mock.module("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(
      readonly ctx: unknown,
      readonly env: unknown,
    ) {}
  },
  env: {
    GAME_FILES: { head: async () => null },
    HYPERDRIVE: {
      get connectionString() {
        return address.getStore();
      },
    },
  },
  waitUntil: () => {},
}));
