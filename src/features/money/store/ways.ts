import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import type { SavedWay } from "../pay-state.ts";
import type { Payouts, TaxForms, Way } from "../ports.ts";

// How a person is paid: every bank and wallet they saved, and what the provider and the tax company last said about them. A
// change is a new row, so the way a payday was made with is never lost. No answer from here holds an address or a token. Nothing
// here asks "is it you?", so only `payWays` calls what writes.

type Tx = Prisma.TransactionClient;
/** Someone in one session of theirs. */
export interface Payer { userId: string; sessionId: string }
/** What the provider says about a person, once it could be asked. */
export type PersonAtProvider = Exclude<Awaited<ReturnType<Payouts["person"]>>, { down: true }>;
export type TaxFormState = Exclude<Awaited<ReturnType<TaxForms["state"]>>, { down: true }>["state"];
/** A way as its owner and the staff see it. */
export interface ShownWay extends SavedWay { id: string; kind: "bank" | "usdc"; last4: string; network: string | null }
/** `gone`: they left, or this session was ended meanwhile. `refused`: the bank or the network sent a payout on it back. */
export type KeptWay = { way: ShownWay; now: Date } | "gone" | "missing" | "refused" | "unfinished";

const shown = { id: true, kind: true, last4: true, network: true, addedAt: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true } as const;
const whole = { ...shown, token: true, address: true, country: true } as const;
type Row = Prisma.PayoutWayGetPayload<{ select: typeof whole }>;

export const wayLimiter = (clock: Clock) => createRateLimiter(prisma(), clock);

/** Every way someone saved, the newest first. */
export const waysOf = (userId: string): Promise<ShownWay[]> => prisma().payoutWay.findMany({ where: { userId }, orderBy: { addedAt: "desc" }, select: shown });

/** What is known of someone's ID check and tax form. */
export async function checksOf(userId: string) {
  const row = await prisma().payoutPerson.findUnique({ where: { userId }, select: { check: true, tax: true, taxWhere: true } });
  return row ?? { check: "none" as const, tax: "none" as const, taxWhere: null };
}

/**
 * One change to how someone is paid, with their account held: two presses take turns, and the purge of an account that is
 * leaving waits for this or leaves nothing for it to add. A session that was ended while the provider was asked changes nothing.
 *
 * A database error can hold the values that were being written. So none of it goes on, only which kind it was.
 */
function changing<T>({ userId, sessionId }: Payer, clock: Clock, work: (tx: Tx, now: Date) => Promise<T>): Promise<T | "gone"> {
  return prisma().$transaction(async tx => {
    const held = await tx.$queryRaw<unknown[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR NO KEY UPDATE`;
    // After the wait for the lock, so a way is as old as its save and not as its press.
    const now = new Date(clock.epochMs());
    if (!held.length || !await tx.session.count({ where: { id: sessionId, userId, expiresAt: { gt: now } } })) return "gone";
    return work(tx, now);
  }).catch((error: unknown) => {
    const code: unknown = Object(error).code;
    throw new Error("How someone is paid could not be saved: " + (typeof code === "string" && /^P\d{4}$/.test(code) ? code : "unknown"));
  });
}

const allOf = (tx: Tx, userId: string): Promise<Row[]> => tx.payoutWay.findMany({ where: { userId }, orderBy: { addedAt: "desc" }, select: whole });
/** The same bank, or the same wallet: an address means the same in capitals. */
const samePlace = (row: Pick<Row, "token" | "address" | "network">, to: Way) => "bank" in to ? row.token === to.bank
  : row.network === to.network && row.address?.toLowerCase() === to.usdc.toLowerCase();

/** Saves a way, unless it is the one they have and nothing is wrong with it. So a form that is finished twice is one change. */
async function add(tx: Tx, userId: string, to: Way, about: Pick<Row, "last4"> & Partial<Row>, now: Date): Promise<ShownWay> {
  const [newest] = await allOf(tx, userId);
  if (newest && samePlace(newest, to) && !newest.refusedAt) return tx.payoutWay.findUniqueOrThrow({ where: { id: newest.id }, select: shown });
  const { last4, country, confirmAskedAt, confirmedAt } = about;
  const place = "bank" in to ? { kind: "bank" as const, token: to.bank, country } : { kind: "usdc" as const, address: to.usdc, network: to.network };
  return tx.payoutWay.create({ data: { userId, ...place, last4, addedAt: now, confirmAskedAt, confirmedAt }, select: shown });
}

export const addWallet = (who: Payer, wallet: { usdc: string; network: string }, clock: Clock): Promise<KeptWay> =>
  changing(who, clock, async (tx, now): Promise<KeptWay> => ({ way: await add(tx, who.userId, wallet, { last4: wallet.usdc.slice(-4) }, now), now }));

const keepCheck = (tx: Tx, userId: string, check: PersonAtProvider["check"], checkAt: Date) =>
  tx.payoutPerson.upsert({ where: { userId }, create: { userId, check, checkAt }, update: { check, checkAt } });

/** What came of a bank form: the ID check, and the bank when they gave one. */
export const addBank = (who: Payer, { check, bank }: PersonAtProvider, clock: Clock): Promise<KeptWay> => changing(who, clock, async (tx, now): Promise<KeptWay> => {
  await keepCheck(tx, who.userId, check, now);
  if (!bank) return "unfinished";
  const { token, last4, country } = bank;
  return { way: await add(tx, who.userId, { bank: token }, { last4, country }, now), now };
});

/** Goes back to a bank or a wallet they saved before. One that was refused has to be saved afresh, and a question about it stays open. */
export const useAgain = (who: Payer, id: string, clock: Clock): Promise<KeptWay> => changing(who, clock, async (tx, now): Promise<KeptWay> => {
  const ways = await allOf(tx, who.userId), asked = ways.find(way => way.id === id);
  const to: Way | null = asked?.token ? { bank: asked.token } : asked?.address && asked.network ? { usdc: asked.address, network: asked.network } : null;
  // What became of it since counts, and that is on the newest row of the same bank or wallet.
  const latest = to && ways.find(way => samePlace(way, to));
  if (!to || !latest) return "missing";
  return latest.refusedAt ? "refused" : { way: await add(tx, who.userId, to, latest, now), now };
});

/** Yes, this wallet is theirs. False when nobody asked about it. */
export const confirmWay = (who: Payer, id: string, clock: Clock) => changing(who, clock, async (tx, confirmedAt) =>
  (await tx.payoutWay.updateMany({ where: { id, userId: who.userId, confirmAskedAt: { not: null } }, data: { confirmedAt } })).count > 0);

/** Where they said they pay tax, which picks the form. */
export const keepTaxPlace = (who: Payer, taxWhere: "us" | "other", clock: Clock) => changing(who, clock, tx =>
  tx.payoutPerson.upsert({ where: { userId: who.userId }, create: { userId: who.userId, taxWhere }, update: { taxWhere }, select: { userId: true } }));

/** Keeps what the provider and the tax company answered. One that could not be asked is null, and what it said last stays. */
export const keepChecks = (who: Payer, check: PersonAtProvider["check"] | null, tax: TaxFormState | null, clock: Clock) => changing(who, clock, async (tx, now) => {
  const { userId } = who;
  if (check) await keepCheck(tx, userId, check, now);
  if (!tax) return;
  const old = await tx.payoutPerson.findUnique({ where: { userId }, select: { tax: true } });
  // Pay goes on while a changed form is checked. Once a form is done, only one that has to be fixed stops it.
  if (old?.tax === "done" && tax === "none") return;
  await tx.payoutPerson.upsert({ where: { userId }, create: { userId, tax, taxAt: now }, update: { tax, taxAt: now } });
});

/** What someone wrote in the test form, which is all the memory the fakes have. */
export const keepTestForm = (who: Payer, { check, bank, tax }: { check?: PersonAtProvider["check"]; bank?: NonNullable<PersonAtProvider["bank"]>; tax?: TaxFormState }, clock: Clock) =>
  changing(who, clock, async (tx, now) => {
    const { userId } = who, said = { ...(check && { check, checkAt: now }), ...(tax && { tax, taxAt: now }) };
    await tx.payoutPerson.upsert({ where: { userId }, create: { userId, ...said }, update: said });
    if (bank) await tx.payoutWay.create({ data: { userId, kind: "bank", ...bank, addedAt: now } });
  });
