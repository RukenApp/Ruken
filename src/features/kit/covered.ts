import { COVERED_SINCE, type Consent } from "../shell/consent.ts";

export { COVERED_SINCE };

/** Whether an achievement, a stat or an event may be kept, and its maker asked for one. A preview is always open, because nobody real plays there. */
export const reportsOpen = (root: { auth: { production: boolean } }, since: string | null = COVERED_SINCE) =>
  !root.auth.production || since !== null;

/** Whether a person said yes to events. A yes from before the switch spoke of them is not one: the cookie card still has to ask about it. */
export const saidYesToEvents = ({ analytics, answered }: Pick<Consent, "analytics" | "answered">) =>
  analytics && answered;
