// Whose language the server answers in, and what is off for them: a request's own, for as long as it runs and for what it leaves to do after its answer.
import { AsyncLocalStorage } from "node:async_hooks";
import { hiddenBy, type Hidden } from "../hidden.ts";
import { askedBy } from "../words/asked.ts";

interface Asker {
  readonly language: string;
  /** What is off for them (src/lib/hidden.ts). */
  readonly hides?: ReadonlySet<Hidden>;
}

const answers = new AsyncLocalStorage<Asker>();
askedBy(() => answers.getStore()?.language ?? "en");
hiddenBy(what => answers.getStore()?.hides?.has(what) ?? false);

/** Answers in `to`'s language, read at each word, so it follows the account once that is known. */
export const answering = <T>(to: Asker, work: () => T): T => answers.run(to, work);
