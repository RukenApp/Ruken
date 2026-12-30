import type { AppRoot } from "../../lib/server/root.ts";
import { readPayouts, readTakings, readTaxForms } from "./answers.ts";
import { fakePayouts } from "./fake-payouts.ts";
import { fakeTakings } from "./fake-takings.ts";
import { fakeTaxForms } from "./fake-tax.ts";
import type { Payouts, Takings, TaxForms } from "./ports.ts";
import { fakeRows } from "./store/fake-rows.ts";

type Root = Pick<AppRoot, "auth">;

/** Whoever calls this forgot to ask `moneyOn` first. */
const no = async () => {
  throw new Error("Money is off");
};
const off: { takings: Takings; payouts: Payouts; taxForms: TaxForms } = {
  takings: { name: "off", costs: no, disputes: no, answer: no, report: no },
  payouts: { name: "off", bankForm: no, person: no, held: no, send: no, find: no },
  taxForms: { name: "off", form: no, state: no },
};
const fakes: typeof off = {
  takings: readTakings(fakeTakings(fakeRows)),
  payouts: readPayouts(fakePayouts(fakeRows)),
  taxForms: readTaxForms(fakeTaxForms(fakeRows)),
};
const pick = (root: Root) => (root.auth.production ? off : fakes);

/** Production moves no money before the owner turns a provider on, and never uses a fake. */
export const takingsOf = (root: Root) => pick(root).takings;
export const payoutsOf = (root: Root) => pick(root).payouts;
export const taxFormsOf = (root: Root) => pick(root).taxForms;

/** Whether there is a provider at all. While there is none, the money jobs stop before their first query. */
export const moneyOn = (root: Root) => payoutsOf(root).name !== "off";

/**
 * From when a computer that is let in may read its person's pay in production, as "2027-06-01T15:00:00Z". Null while nobody is paid. The page
 * that lets one in says so only while money is on, and a code lives for ten minutes, so this is at least ten minutes after that went live.
 */
export const MONEY_SINCE: string | null = null;
/** Whether a computer that was let in then may read about money. One from before was let in by a page that didn't say so, and its person lets it in again. */
export const keyReadsMoney = (root: Root, letInAt: Date, since: string | null = MONEY_SINCE, on = moneyOn(root)) =>
  !on || !root.auth.production || (since !== null && letInAt >= new Date(since));
