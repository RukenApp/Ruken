// Whose language the server answers in: a request's own, for as long as it runs and for what it leaves to do after its answer.
import { AsyncLocalStorage } from "node:async_hooks";
import { askedBy } from "../words/asked.ts";

const answers = new AsyncLocalStorage<{ readonly language: string }>();
askedBy(() => answers.getStore()?.language ?? "en");

/** Answers in `to`'s language, read at each word, so it follows the account once that is known. */
export const answering = <T>(to: { readonly language: string }, work: () => T): T => answers.run(to, work);
