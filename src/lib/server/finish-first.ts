// Work a request began before anyone knew it would be needed, such as the rest of a page whose game turns out not to exist. The
// request's database connection closes after it (src/lib/server/db.ts), also when the answer goes first: cut off in the middle, it would tell of a
// fault that isn't one.
import { AsyncLocalStorage } from "node:async_hooks";

const requests = new AsyncLocalStorage<Promise<unknown>[]>();

/** Keeps the running request's connection open until this work has ended, however it ends. */
export const finishFirst = (work: Promise<unknown>) => void requests.getStore()?.push(work);

/** Runs a request. What it says to finish first is added to `begun`. */
export const beginning = <T>(begun: Promise<unknown>[], request: () => T): T => requests.run(begun, request);
