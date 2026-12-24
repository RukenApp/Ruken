import { chicagoDayOf, systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { accountsOf } from "../accounts/accounts.ts";
import { payoutsOf, taxFormsOf } from "./adapters.ts";
import { addMonths, monthOf, paydayOf, waysFixedAt, type Day } from "./calendar.ts";
import { addBank, addWallet, checksOf, confirmWay, keepChecks, keepTaxPlace, keepTestForm, useAgain, wayLimiter, type KeptWay, type Payer } from "./store/ways.ts";

// How a person says where their money goes (section 6.3): is it you, then a bank on the provider's own form or a wallet they
// type. The provider is asked only between transactions. No answer, log or error here holds an address or a token.

/** The network a wallet has to be on, which the screen names. Which one it is for real money is settled with the provider. */
export const WALLET_NETWORK = "Base";
/** An address of that kind, and not the one made of zeros, which nobody has. */
const isWallet = (address: string) => /^0x[0-9a-fA-F]{40}$/.test(address) && !/^0x0{40}$/.test(address);

const HOUR = 3_600_000;
const CHANGES = { max: 10, windowMs: HOUR }, LOOKS = { max: 60, windowMs: HOUR };

/** The first payday, from `now` on, that uses a way saved at `addedAt`. One saved once the 10th has begun waits for the next month's. */
export function paidFrom(addedAt: Date, now = addedAt): Day {
  const before = (at: Date) => addMonths(monthOf(at.getTime()), -1);
  let month = before(addedAt);
  if (addedAt >= waysFixedAt(month)) month = addMonths(month, 1);
  if (month < before(now)) month = before(now);
  return paydayOf(month) < chicagoDayOf(now.getTime()) ? paydayOf(addMonths(month, 1)) : paydayOf(month);
}

const said = (value: unknown) => typeof value === "string" ? value.trim() : "";
const saved = (kept: KeptWay) => typeof kept === "string" ? { outcome: kept }
  : { outcome: "saved" as const, kind: kept.way.kind, last4: kept.way.last4, from: paidFrom(kept.way.addedAt, kept.now) };

/**
 * Everything a person can do about how they are paid. While there is no provider each answers `off`, before any query and before
 * any text is sent. A proof comes from `sure`, in the same session, and `expired` means it has to be asked again.
 */
export function payWays(root: AppRoot, clock = systemClock, payouts = payoutsOf(root), taxForms = taxFormsOf(root)) {
  const off = payouts.name === "off";
  const isYou = () => accountsOf(root, undefined, clock).credentials.pay;
  const mayChange = async ({ userId }: Payer) => (await wayLimiter(clock).hit("api:money:ways:" + userId, CHANGES)).allowed;
  const mayLook = async ({ userId }: Payer) => (await wayLimiter(clock).hit("api:money:looks:" + userId, LOOKS)).allowed;

  /** A change with a proof, inside its limit. The proof is first, so only the person themselves uses up their changes. */
  async function change<T>(who: Payer, proof: unknown, work: () => Promise<T>) {
    if (off) return { outcome: "off" as const };
    if (!await isYou().proved(who, "pay", said(proof))) return { outcome: "expired" as const };
    return await mayChange(who) ? work() : { outcome: "many" as const };
  }

  return {
    /** Their password, or the 6 numbers we text them. The answer to either is a proof that lasts ten minutes. */
    async sure(who: Payer, address: string, how: { password: string } | { text: true } | { code: string }): Promise<{ outcome: string } | { outcome: string; proof: string }> {
      return off ? { outcome: "off" } : isYou().sure(who, address, how);
    },

    async saveWallet(who: Payer, { address, proof }: { address: unknown; proof: unknown }) {
      const usdc = said(address);
      // A slip of the finger isn't one of their changes.
      if (!off && !isWallet(usdc)) return { outcome: "address" as const };
      return change(who, proof, async () => saved(await addWallet(who, { usdc, network: WALLET_NETWORK }, clock)));
    },

    /** Opens the provider's bank form. The proof that comes back is for `finishBank` and nothing else. */
    openBank: (who: Payer, { back, proof }: { back: string; proof: unknown }) => change(who, proof, async () => {
      const finish = await isYou().forBank(who, said(proof));
      if (!finish) return { outcome: "expired" as const };
      const form = await payouts.bankForm(who.userId, back);
      return "down" in form ? { outcome: "down" as const } : { outcome: "form" as const, url: form.url, proof: finish };
    }),

    /** The form is done, so the provider is asked what came of it. Done twice, it is one change. */
    async finishBank(who: Payer, { proof }: { proof: unknown }) {
      if (off) return { outcome: "off" as const };
      if (!await isYou().proved(who, "bank", said(proof))) return { outcome: "expired" as const };
      if (!await mayLook(who)) return { outcome: "many" as const };
      const known = await payouts.person(who.userId);
      return "down" in known ? { outcome: "down" as const } : saved(await addBank(who, known, clock));
    },

    /** Goes back to a bank or a wallet they saved before. */
    useAgain: (who: Payer, { way, proof }: { way: unknown; proof: unknown }) => change(who, proof, async () => saved(await useAgain(who, said(way), clock))),

    /** "Yes, that's mine", about the wallet they were shown. */
    confirm: (who: Payer, { way, proof }: { way: unknown; proof: unknown }) => change(who, proof, async () => {
      const done = await confirmWay(who, said(way), clock);
      return { outcome: done === "gone" ? done : done ? "confirmed" as const : "missing" as const };
    }),

    /** Opens the tax form. It changes nothing about where the money goes, so it asks for no proof. */
    async openTax(who: Payer, where: "us" | "other", back: string) {
      if (off) return { outcome: "off" as const };
      if (!await mayLook(who)) return { outcome: "many" as const };
      const form = await taxForms.form(who.userId, where, back);
      if ("down" in form) return { outcome: "down" as const };
      return await keepTaxPlace(who, where, clock) === "gone" ? { outcome: "gone" as const } : { outcome: "form" as const, url: form.url };
    },

    /** Asks again how the ID check and the tax form stand. It never saves a bank. */
    async look(who: Payer) {
      if (off) return { outcome: "off" as const };
      if (!await mayLook(who)) return { outcome: "many" as const };
      const [known, form] = await Promise.all([payouts.person(who.userId), taxForms.state(who.userId)]);
      if (await keepChecks(who, "down" in known ? null : known.check, "down" in form ? null : form.state, clock) === "gone") return { outcome: "gone" as const };
      if ("down" in known || "down" in form) return { outcome: "down" as const };
      return { outcome: "known" as const, ...await checksOf(who.userId) };
    },

    /** The page that stands in for the provider's bank form and the tax form. Only the fakes have one. */
    async fillTestForm(who: Payer, form: Parameters<typeof keepTestForm>[1]) {
      if (payouts.name !== "fake") return { outcome: "off" as const };
      return { outcome: await keepTestForm(who, form, clock) === "gone" ? "gone" as const : "saved" as const };
    },
  };
}
