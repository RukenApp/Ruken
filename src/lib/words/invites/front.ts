import type { Wanted } from "../index.ts";
import { together } from "../together.ts";
import { pickPublicWords } from "../public/index.ts";
import { pickInviteWords } from "./index.ts";

/** What the public pages, the opening screen and the "Sign in first" card say while Ruken is invite only. The server sends it with the page, so while Ruken is open nobody downloads any of it. */
export function betaWords(wanted: Wanted, waits = false) {
  const {
    beta: label,
    join,
    only,
    sent,
    home,
    waiting: { title, few, now },
  } = pickInviteWords(wanted);
  return {
    label,
    join,
    home,
    /** The Press kit adds it to the paragraph people copy. */
    only,
    ask: together(only, sent),
    waiting: { title, line: together(few, now) },
    /** The box in the public pages' menu. Someone on the wait list has an account already. */
    box: waits
      ? { title, line: few, button: pickPublicWords(wanted).back, href: "/feed" }
      : { title: home.title, line: together(home.line, sent), button: join, href: "/sign-up" },
  };
}
export type BetaWords = ReturnType<typeof betaWords>;
