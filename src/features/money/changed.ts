import { captureException } from "@sentry/sveltekit";
import { StatementChanged } from "./store/statements.ts";

/** Tells of statements that aren't as they were written, by their ids. That never passes by itself, and it is about what people are paid, so a person has to look at it. */
export function tellChanged(ids: readonly string[]) {
  for (const id of ids) {
    console.error(`Statement ${id} isn't as it was written. A person has to look at it now.`);
    captureException(new StatementChanged(id), { level: "fatal" });
  }
}
