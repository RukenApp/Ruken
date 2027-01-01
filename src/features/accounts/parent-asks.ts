import { createHash, randomBytes } from "node:crypto";
import { isAdultOn } from "./age.ts";
import { chicagoDayOf, type Clock } from "../../lib/clock.ts";
import { type AccountDatabase, holdsYes, parentRepository } from "./repository.ts";
import type { Texter } from "../../lib/server/text.ts";
import type { Mailer } from "../../lib/server/mail.ts";
import { hashNumber, typedNumber } from "./phone.ts";
import { inboxOf, isEmail, typedEmail } from "./email.ts";
import { sendNotice } from "./notices.ts";
import { messagesIn } from "./text-words.ts";
export { holdsYes } from "./repository.ts";

// A parent's yes (learned feed spec 6.5, unit I): a teen asks a parent, Ruken texts or emails the parent a link, and the parent's
// Yes turns on the teen's learning feed until the parent turns it off. The link's secret part is the one-time code, so
// the parent never types one; only its hash is kept, and the parent's number or address only as a keyed hash.

/** How long an unanswered ask stays open. */
export const ASK_DAYS = 5;
/** How many texts a teen may send parents in a day (a rolling 24 hours). */
export const TEXTS_A_DAY = 3;

/**
 * How many asks one phone number may be texted in a day, from every teen together. The mechanism is public; the
 * deploy's number is not (the owner, 2026-11-22: spam numbers go private). The deploy sets it in the Worker secret
 * PARENT_ASK_LIMITS; this stand-in, as strict as the limit on one teen, is what holds wherever the secret is missing.
 */
export interface ParentAskLimits {
  perNumberADay: number;
}

export const STAND_IN_PARENT_ASK_LIMITS: ParentAskLimits = { perNumberADay: 3 };

/** Reads PARENT_ASK_LIMITS; anything missing or out of shape is the stand-in, and one line is logged without values. */
export function readParentAskLimits(raw: string | undefined, log: (line: string) => void): ParentAskLimits {
  if (raw === undefined || raw === "") return STAND_IN_PARENT_ASK_LIMITS;
  try {
    const parsed: unknown = JSON.parse(raw);
    const perNumberADay = (parsed as { perNumberADay?: unknown } | null)?.perNumberADay;
    if (Number.isSafeInteger(perNumberADay) && (perNumberADay as number) >= 1)
      return { perNumberADay: perNumberADay as number };
  } catch {
    // Not JSON: the stand-in, as below.
  }
  log("PARENT_ASK_LIMITS is not in shape: the stand-in limits are used");
  return STAND_IN_PARENT_ASK_LIMITS;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const NAME_LONGEST = 30;

/**
 * What Your feed shows a teen whose feed does not learn: nothing asked yet, an ask waiting for the parent, or a yes
 * that waits for `teenPersonal`.
 */
export type AskState = "none" | "waiting" | "yes";

export type AskOutcome =
  | "texted"
  | "bad-name"
  | "bad-number"
  | "own"
  | "refused-number"
  | "waiting"
  | "has-yes"
  | "adult"
  | "too-many"
  | "not-sent";

/** What the parent's link shows. `held` says whether a yes turns the feed on now (`teenPersonal`). */
export type ParentPage =
  { kind: "open" } | { kind: "yes"; held: boolean } | { kind: "no" } | { kind: "off" } | { kind: "ended" };

export type ParentChoice = "yes" | "no" | "off";

export interface ParentAsksDeps {
  db: AccountDatabase;
  clock: Clock;
  /** What sends the link, and the server's secret for the keyed hash of the parent's number or address. */
  texting: () => {
    texter: Texter;
    mailer: Mailer;
    secret: string;
    production: boolean;
    /** The language of the teen's page. Nobody knows the parent's. */ language?: string;
  };
  /** No parent gets a text while texts are off. */
  emailOnly?: boolean;
  /** FEED_PUBLIC's `teenPersonal`: off, a yes is kept but the feed stays calm. */
  teenPersonal: () => boolean;
  /** The private per-number limit (PARENT_ASK_LIMITS); left out, the stand-in. */
  limits?: () => ParentAskLimits;
}

export type ParentAsks = ReturnType<typeof createParentAsks>;

const hashOf = (token: string): string => createHash("sha256").update(token).digest("hex");

/**
 * The first name as typed, tidied, or null when it could not be one: letters, with spaces, dots, dashes and apostrophes
 * between them. A link or a number cannot get into the text this way.
 */
export function nameOf(typed: string): string | null {
  const name = typed.trim().replace(/\s+/g, " ");
  if (name.length === 0 || name.length > NAME_LONGEST) return null;
  return /^\p{L}[\p{L}\p{M} '.-]*$/u.test(name) ? name : null;
}

export function createParentAsks(deps: ParentAsksDeps) {
  const { db, clock } = deps;
  const rows = parentRepository(db, clock, ASK_DAYS * DAY_MS, TEXTS_A_DAY);
  const openSince = () => new Date(clock.epochMs() - ASK_DAYS * DAY_MS);

  function pageOfRow(row: { askedAt: Date; answer: "yes" | "no" | null; revokedAt: Date | null }): ParentPage {
    if (row.answer === "yes")
      return row.revokedAt === null ? { kind: "yes", held: deps.teenPersonal() } : { kind: "off" };
    if (row.answer === "no") return { kind: "no" };
    if (row.revokedAt !== null || row.askedAt <= openSince()) return { kind: "ended" };
    return { kind: "open" };
  }

  return {
    async stateOf(teenUserId: string): Promise<AskState> {
      if (await holdsYes(db, teenUserId)) return "yes";
      return (await rows.hasOpen(teenUserId)) ? "waiting" : "none";
    },

    /**
     * Texts or emails the parent a link, once the name and the number or address are right and the teen has no ask open, no yes holding and
     * texts left today. The ask is kept before the text goes, so two presses at once cannot both text; a text that
     * could not go ends its ask.
     */
    async ask(
      teenUserId: string,
      typed: { name: string; country: string; phone: string; email?: string },
      origin: string,
    ): Promise<AskOutcome> {
      const name = nameOf(typed.name);
      if (name === null) return "bad-name";
      const { texter, mailer, secret, production, language } = deps.texting();
      const number = typed.email ? typedEmail(typed.email, production) : typedNumber(typed.country, typed.phone);
      if (number === null || (deps.emailOnly && !isEmail(number))) return "bad-number";
      const token = randomBytes(32).toString("base64url");

      const limit = (deps.limits?.() ?? STAND_IN_PARENT_ASK_LIMITS).perNumberADay;
      const kept = await rows.keep(
        teenUserId,
        number,
        hashNumber(isEmail(number) ? inboxOf(number) : number, secret),
        hashOf(token),
        limit,
      );
      if (typeof kept === "string") return kept;

      let sent = false;
      try {
        const { parent, locale } = await messagesIn(null, language);
        sent = await sendNotice({ texter, mailer }, number, {
          subject: parent.subject(name),
          body: parent.body(name, `${origin}/parent/${token}`),
          button: parent.button,
          language: locale,
        });
      } catch (error) {
        console.error(`parent's yes: the text did not go: ${error instanceof Error ? error.name : "unknown error"}`);
      }
      if (sent) return "texted";
      await rows.end(kept.id);
      return "not-sent";
    },

    /** Ends the teen's open ask, if there is one: its link then says it has ended. */
    async cancel(teenUserId: string): Promise<void> {
      await rows.cancel(teenUserId);
    },

    // A bearer link never exposes account identifiers, contact details or the stored birthday.
    async details(token: string) {
      const row = await rows.find(hashOf(token));
      if (!row || row.teen.status !== "active" || isAdultOn(row.teen.adultOn, clock)) return { kind: "ended" } as const;
      const page = pageOfRow(row);
      if (page.kind === "ended") return page;
      const today = chicagoDayOf(clock.epochMs());
      const adult = row.teen.adultOn?.toISOString().slice(0, 10);
      const age = adult
        ? 18 + Number(today.slice(0, 4)) - Number(adult.slice(0, 4)) - Number(today.slice(5) < adult.slice(5))
        : null;
      return { ...page, name: row.teen.name.trim().split(/\s+/)[0] ?? "", age, answeredAt: row.answeredAt };
    },

    /** What the parent's link shows. A link Ruken never made shows the same as an ended one. */
    async pageOf(token: string): Promise<ParentPage> {
      const row = await rows.find(hashOf(token));
      return row === null ? { kind: "ended" } : pageOfRow(row);
    },

    /**
     * The parent's press. Yes and No answer an open ask; Turn it off ends a yes, and what the feed learned from the teen
     * goes with it, so turning it on again starts fresh. Any other press changes nothing and shows the link as it is.
     */
    async answer(token: string, choice: ParentChoice): Promise<ParentPage> {
      return rows.answer(hashOf(token), choice, pageOfRow);
    },
  };
}
