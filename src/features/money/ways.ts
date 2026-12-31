import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { accountsOf } from "../accounts/accounts.ts";
import { payoutsOf, taxFormsOf } from "./adapters.ts";
import { RUKEN } from "./cash-out.ts";
import { addMonths, monthOf, paydayOf, waysFixedAt, type Day } from "./calendar.ts";
import { within } from "./daily.ts";
import { newsSince } from "./news.ts";
import type { Down, Payouts, TaxForms } from "./ports.ts";
import type { NewPlace } from "./store/cash-out.ts";
import type { ToAsk } from "./store/payday.ts";
import {
  addBank,
  addWallet,
  checksOf,
  confirmWay,
  isYoung,
  keepChecks,
  keepChecksFor,
  keepTaxPlace,
  keepTestForm,
  useAgain,
  wayLimiter,
  type KeptWay,
  type Payer,
} from "./store/ways.ts";
import { isWallet } from "./wallet-address.ts";
import { alarm } from "../../lib/server/alarm.ts";

// How a person says where their money goes (section 6.3): is it you, then a bank on the provider's own form or a wallet they
// type. The provider is asked only between transactions. No answer, log or error here holds an address or a token.

/** The network a wallet has to be on, which the screen names. Which one it is for real money is settled with the provider. */
export const WALLET_NETWORK = "Base";

const HOUR = 3_600_000;
/** `changes` is what was saved, or typed as a wallet. The others are tries. */
const LIMITS = {
  changes: { max: 10, windowMs: HOUR },
  forms: { max: 20, windowMs: HOUR },
  finishes: { max: 30, windowMs: HOUR },
  taxes: { max: 20, windowMs: HOUR },
  looks: { max: 60, windowMs: HOUR },
};

/** The first payday, from `now` on, that uses a way saved at `addedAt`. One saved once the 10th has begun waits for the next month's. */
export function paidFrom(addedAt: Date, now = addedAt): Day {
  const before = (at: Date) => addMonths(monthOf(at.getTime()), -1);
  let month = before(addedAt);
  if (addedAt >= waysFixedAt(month)) month = addMonths(month, 1);
  if (month < before(now)) month = before(now);
  return paydayOf(month) < chicagoDayOf(now.getTime()) ? paydayOf(addMonths(month, 1)) : paydayOf(month);
}

const said = (value: unknown) => (typeof value === "string" ? value.trim() : "");
/** One that wasn't saved is named, so the person can go back to that one and to no other. `told`: the Studio inbox has it. One they saved long ago and saved again is no change, so it doesn't. */
const saved = (kept: KeptWay) =>
  typeof kept === "string"
    ? { outcome: kept }
    : "not" in kept
      ? { outcome: kept.not, kind: kept.way.kind, last4: kept.way.last4, way: kept.way.id }
      : {
          outcome: "saved" as const,
          kind: kept.way.kind,
          last4: kept.way.last4,
          from: paidFrom(kept.way.addedAt, kept.now),
          told: kept.way.addedAt >= newsSince(kept.now.getTime()),
        };

/**
 * Everything a person can do about how they are paid. While there is no provider each answers `off`, before any query and before
 * any text is sent. A proof comes from `sure`, in the same session, and `expired` means it has to be asked again. `gone` is an account that is leaving, and `young` is someone under 18: no form that asks who they are opens for them, until the owner says how they are paid.
 */
export function payWays(root: AppRoot, clock = systemClock, payouts = payoutsOf(root), taxForms = taxFormsOf(root)) {
  const off = payouts.name === "off";
  const isYou = () => accountsOf(root, undefined, clock).credentials.pay;
  const may = async ({ userId }: Payer, what: keyof typeof LIMITS) =>
    (await wayLimiter(clock).hit(`api:money:${what}:${userId}`, LIMITS[what])).allowed;
  const changesLeft = async ({ userId }: Payer) =>
    (await wayLimiter(clock).count("api:money:changes:" + userId, LIMITS.changes)) < LIMITS.changes.max;

  /** What needs a proof, inside its limit. The proof is first, so only the person themselves uses up their tries. */
  async function proven<T>(who: Payer, proof: unknown, what: keyof typeof LIMITS, work: () => Promise<T>) {
    if (off) return { outcome: "off" as const };
    const stands = await isYou().checkProof(who, "pay", said(proof));
    if (stands !== "ok") return { outcome: stands };
    return (await may(who, what)) ? work() : { outcome: "many" as const };
  }

  return {
    /** Their password, or the 6 numbers we text them. The answer to either is a proof that lasts ten minutes. */
    async sure(
      who: Payer,
      address: string,
      how: { password: string } | { text: true } | { code: string },
    ): Promise<{ outcome: string } | { outcome: string; proof: string } | { outcome: string; end: string }> {
      return off ? { outcome: "off" } : isYou().sure(who, address, how);
    },

    async saveWallet(who: Payer, { address, proof }: { address: unknown; proof: unknown }) {
      const usdc = said(address);
      // A slip of the finger isn't one of their changes.
      if (!off && !isWallet(usdc)) return { outcome: "address" as const };
      return proven(who, proof, "changes", async () =>
        saved(await addWallet(who, { usdc, network: WALLET_NETWORK }, clock)),
      );
    },

    /** Opens the provider's bank form. The proof that comes back is for `finishBank` and nothing else. A form is no change until it saves a bank. */
    openBank: (who: Payer, { back, proof }: { back: string; proof: unknown }) =>
      proven(who, proof, "forms", async () => {
        if (await isYoung(who.userId, clock)) return { outcome: "young" as const };
        if (!(await changesLeft(who))) return { outcome: "many" as const };
        const finish = await isYou().forBank(who, said(proof));
        if (!finish) return { outcome: "expired" as const };
        const form = await payouts.bankForm(who.userId, back);
        return "down" in form
          ? { outcome: "down" as const }
          : { outcome: "form" as const, url: form.url, proof: finish };
      }),

    /** The form is done, so the provider is asked what came of it. Done twice, it is one change, and a late one never undoes a later choice. */
    async finishBank(who: Payer, { proof }: { proof: unknown }) {
      if (off) return { outcome: "off" as const };
      const asked = await isYou().checkProof(who, "bank", said(proof));
      if (asked !== "ok") return { outcome: asked };
      if (!(await may(who, "finishes"))) return { outcome: "many" as const };
      const known = await payouts.person(who.userId);
      if ("down" in known) return { outcome: "down" as const };
      // The provider can take a while, and a new password in between ends the proof.
      const still = await isYou().checkProof(who, "bank", said(proof));
      if (still !== "ok") return { outcome: still };
      const kept = await addBank(who, known, clock);
      if (typeof kept === "object" && "added" in kept && kept.added) await may(who, "changes");
      return saved(kept);
    },

    /** Goes back to a bank or a wallet they saved before. One that said no needs `tryAgain`, which is the press "Try this bank again". */
    useAgain: (who: Payer, { way, proof, tryAgain }: { way: unknown; proof: unknown; tryAgain?: unknown }) =>
      proven(who, proof, "changes", async () => saved(await useAgain(who, said(way), tryAgain === true, clock))),

    /** "Yes, that's mine", about the wallet they were shown. */
    confirm: (who: Payer, { way, proof }: { way: unknown; proof: unknown }) =>
      proven(who, proof, "changes", async () => {
        const done = await confirmWay(who, said(way), clock);
        return { outcome: done === "gone" ? done : done ? ("confirmed" as const) : ("missing" as const) };
      }),

    /** Opens the tax form. It says who earns the money, so a session someone took must not open it in their name. */
    openTax: (who: Payer, { where, back, proof }: { where: "us" | "other"; back: string; proof: unknown }) =>
      proven(who, proof, "taxes", async () => {
        if (await isYoung(who.userId, clock)) return { outcome: "young" as const };
        const form = await taxForms.form(who.userId, where, back);
        if ("down" in form) return { outcome: "down" as const };
        return (await keepTaxPlace(who, where, clock)) === "gone"
          ? { outcome: "gone" as const }
          : { outcome: "form" as const, url: form.url };
      }),

    /** Asks again how the ID check and the tax form stand. It never saves a bank. `down` says which of them couldn't be asked about. */
    async look(who: Payer) {
      if (off) return { outcome: "off" as const };
      if (!(await may(who, "looks"))) return { outcome: "many" as const };
      const [known, form] = await Promise.all([payouts.person(who.userId), taxForms.state(who.userId)]);
      if (
        (await keepChecks(who, "down" in known ? null : known.check, "down" in form ? null : form.state, clock)) ===
        "gone"
      )
        return { outcome: "gone" as const };
      if ("down" in known || "down" in form)
        return { outcome: "down" as const, check: "down" in known, tax: "down" in form };
      return { outcome: "known" as const, ...(await checksOf(who.userId)) };
    },

    /** The page that stands in for the provider's bank form and the tax form. Only the fakes have one. */
    async fillTestForm(who: Payer, form: Parameters<typeof keepTestForm>[1]) {
      if (payouts.name !== "fake") return { outcome: "off" as const };
      return { outcome: (await keepTestForm(who, form, clock)) === "gone" ? ("gone" as const) : ("saved" as const) };
    },
  };
}

/**
 * Where the owner wants Ruken's money to go: the bank the provider has for Ruken itself, or a wallet they typed. `none`: the provider has no bank for Ruken. `address`: that is no wallet.
 * It is asked outside any transaction, and nothing is saved here.
 */
export async function rukenPlace(
  root: Pick<AppRoot, "auth">,
  how: { kind: "bank" } | { kind: "usdc"; address: string },
  payouts = payoutsOf(root),
): Promise<NewPlace | "off" | "down" | "none" | "address"> {
  if (payouts.name === "off") return "off";
  if (how.kind === "usdc")
    return isWallet(how.address)
      ? { usdc: how.address, network: WALLET_NETWORK, last4: how.address.slice(-4) }
      : "address";
  const known = await within(payouts.person(RUKEN)).catch(down);
  return "down" in known
    ? "down"
    : known.bank && known.check === "passed"
      ? { bank: known.bank.token, last4: known.bank.last4 }
      : "none";
}

const AT_ONCE = 5,
  ASKING_MS = 40_000,
  down = (): Down => ({ down: true });
/**
 * Asks again how people's ID checks and tax forms stand, and answers about how many nothing new is known. Either can change hours after its form, and
 * nothing tells Ruken. Someone who can't be asked about, or whose answer can't be kept, keeps what was said last, so they hold up nobody
 * else's pay. Nobody new is asked about after 40 seconds, because a person is waiting for this.
 */
export async function askAgain(
  people: readonly ToAsk[],
  clock: Clock,
  payouts: Payouts,
  taxForms: TaxForms,
): Promise<number> {
  const until = clock.epochMs() + ASKING_MS,
    waiting = [...people];
  let missed = 0,
    written = Promise.resolve(true);
  async function ask({ userId, check, tax }: ToAsk) {
    const askedAt = new Date(clock.epochMs());
    const [known, form] = await Promise.all([
      check ? within(payouts.person(userId)).catch(down) : down(),
      tax ? within(taxForms.state(userId)).catch(down) : down(),
    ]);
    const heard = !((check && "down" in known) || (tax && "down" in form));
    // A request has one connection, so what the five hear is written one after another.
    written = written
      .then(() =>
        keepChecksFor(
          userId,
          { check: "down" in known ? null : known.check, tax: "down" in form ? null : form.state, askedAt },
          clock,
        ),
      )
      .then(
        () => heard,
        () => {
          alarm("What was said about someone before a payday was not kept");
          return false;
        },
      );
    if (!(await written)) missed++;
  }
  // Each of the five takes the next one, so someone nobody answers about keeps only one of them waiting.
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (waiting.length && clock.epochMs() < until) await ask(waiting.shift()!);
    }),
  );
  return waiting.length + missed;
}
