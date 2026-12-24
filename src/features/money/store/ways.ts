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
/**
 * `added` is false for the way they have already. `gone`: they left, or this session was ended meanwhile. `refused`: the bank or the
 * network said no to a payout on it, or sent one back, and they haven't said to try it again. `older`: the form gave a bank they had before, and they have chosen another way since.
 */
export type KeptWay = { way: ShownWay; added: boolean; now: Date } | "gone" | "missing" | "refused" | "unfinished" | "older";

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

/** One transaction. A database error can hold the values that were being written. So none of it goes on, only which kind it was. */
const quietly = <T>(work: (tx: Tx) => Promise<T>): Promise<T> => prisma().$transaction(work).catch((error: unknown) => {
  const code: unknown = Object(error).code;
  throw new Error("How someone is paid could not be saved: " + (typeof code === "string" && /^P\d{4}$/.test(code) ? code : "unknown"));
});

/**
 * One change to how someone is paid, with their account held: two presses take turns, and the purge of an account that is
 * leaving waits for this or leaves nothing for it to add. A session that was ended while the provider was asked changes nothing.
 */
const changing = <T>({ userId, sessionId }: Payer, clock: Clock, work: (tx: Tx, now: Date) => Promise<T>): Promise<T | "gone"> => quietly(async tx => {
  const held = await tx.$queryRaw<unknown[]>`SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR NO KEY UPDATE`;
  // After the wait for the lock, so a way is as old as its save and not as its press.
  const now = new Date(clock.epochMs());
  if (!held.length || !await tx.session.count({ where: { id: sessionId, userId, expiresAt: { gt: now } } })) return "gone";
  return work(tx, now);
});

/**
 * Every way of theirs, the newest first, with each row held. So a mark that is being made on one is seen here, or waits and then
 * finds what was added. It holds no key, as a payout may name one of them meanwhile.
 */
async function allOf(tx: Tx, userId: string): Promise<Row[]> {
  await tx.$queryRaw`SELECT "id" FROM "PayoutWay" WHERE "userId" = ${userId} ORDER BY "id" FOR NO KEY UPDATE`;
  return tx.payoutWay.findMany({ where: { userId }, orderBy: { addedAt: "desc" }, select: whole });
}
const placeOf = ({ token, address, network }: Row): Way | null => token ? { bank: token } : address && network ? { usdc: address, network } : null;
/** The same bank, or the same wallet: an address means the same in capitals. */
const samePlace = (row: Row, to: Way) => "bank" in to ? row.token === to.bank : row.network === to.network && row.address?.toLowerCase() === to.usdc.toLowerCase();
/** Always later than the way before it, so the newest is the last one saved also when two servers' clocks differ. */
const after = ([newest]: Row[], now: Date) => new Date(Math.max(now.getTime(), newest ? newest.addedAt.getTime() + 1 : 0));

/**
 * Saves a way, unless it is the one they have and nothing is wrong with it. So a form that is finished twice is one change. What staff
 * asked about the same place, and the answer, goes with it: saving it again is no way round a question.
 */
async function add(tx: Tx, userId: string, ways: Row[], to: Way, about: Pick<Row, "last4"> & { country?: string | null }, now: Date): Promise<KeptWay> {
  const latest = ways.find(way => samePlace(way, to));
  if (latest && latest === ways[0] && !latest.refusedAt) return { way: await tx.payoutWay.findUniqueOrThrow({ where: { id: latest.id }, select: shown }), added: false, now };
  const place = "bank" in to ? { kind: "bank" as const, token: to.bank, country: about.country } : { kind: "usdc" as const, address: to.usdc, network: to.network };
  const asked = { confirmAskedAt: latest?.confirmAskedAt, confirmedAt: latest?.confirmedAt };
  return { way: await tx.payoutWay.create({ data: { userId, ...place, last4: about.last4, addedAt: after(ways, now), ...asked }, select: shown }), added: true, now };
}

export const addWallet = (who: Payer, wallet: { usdc: string; network: string }, clock: Clock): Promise<KeptWay> => changing(who, clock, async (tx, now): Promise<KeptWay> =>
  add(tx, who.userId, await allOf(tx, who.userId), wallet, { last4: wallet.usdc.slice(-4) }, now));

/** Writes one thing on every row there is of the same bank or wallet as this one. False when there was nothing to write it on. */
async function mark(tx: Tx, userId: string, id: string, said: { refusedAt: Date } | { confirmAskedAt: Date } | { confirmedAt: Date }): Promise<boolean> {
  const ways = await allOf(tx, userId), one = ways.find(way => way.id === id), to = one && placeOf(one);
  if (!to) return false;
  const only = "refusedAt" in said ? { refusedAt: null } : "confirmedAt" in said ? { confirmAskedAt: { not: null } } : {};
  return (await tx.payoutWay.updateMany({ where: { id: { in: ways.filter(way => samePlace(way, to)).map(way => way.id) }, ...only }, data: said })).count > 0;
}

/**
 * Says that a payout to a way was refused or came back, or that staff ask whether a wallet is theirs. One bank or wallet can have more than
 * one row, and a payday may use any of them, so all that exist now are marked. A refused one that is saved again starts afresh, and a question goes with it. Nothing else
 * writes either. It holds the ways, so it comes after the ledger, the run and the payout.
 */
export async function markWay(tx: Tx, id: string, said: { refusedAt: Date } | { confirmAskedAt: Date }): Promise<boolean> {
  const way = await tx.payoutWay.findUnique({ where: { id }, select: { userId: true } });
  return !!way && mark(tx, way.userId, id, said);
}

const keepCheck = (tx: Tx, userId: string, check: PersonAtProvider["check"], checkAt: Date) =>
  tx.payoutPerson.upsert({ where: { userId }, create: { userId, check, checkAt }, update: { check, checkAt } });

/**
 * What the provider says now about someone's ID check, when Ruken asks by itself, as before a payday's list. There is no session then, and
 * someone who is leaving still has a last pay to come. False for an account that is gone. It holds the account, so it comes before the ledger.
 */
export const keepCheckOf = (userId: string, check: PersonAtProvider["check"], clock: Clock): Promise<boolean> => quietly(async tx => {
  const held = await tx.$queryRaw<unknown[]>`SELECT id FROM "User" WHERE id = ${userId} AND status <> 'deleted' FOR NO KEY UPDATE`;
  if (!held.length) return false;
  await keepCheck(tx, userId, check, new Date(clock.epochMs()));
  return true;
});

/**
 * What came of a bank form: the ID check, and the bank when they gave one. The provider answers with the last bank it has, so a form that is
 * finished late, or was left unfinished, brings back an old one. That is no choice, and it doesn't make a bank that said no good again.
 * `useAgain` is how they choose either.
 */
export const addBank = (who: Payer, { check, bank }: PersonAtProvider, clock: Clock): Promise<KeptWay> => changing(who, clock, async (tx, now): Promise<KeptWay> => {
  await keepCheck(tx, who.userId, check, now);
  if (!bank) return "unfinished";
  const to = { bank: bank.token }, ways = await allOf(tx, who.userId), latest = ways.find(way => samePlace(way, to));
  if (latest?.refusedAt) return "refused";
  return latest && latest !== ways[0] ? "older" : add(tx, who.userId, ways, to, bank, now);
});

/** Goes back to a bank or a wallet they saved before. One that was refused only when they say to try it again, and that is a new row. */
export const useAgain = (who: Payer, id: string, tryAgain: boolean, clock: Clock): Promise<KeptWay> => changing(who, clock, async (tx, now): Promise<KeptWay> => {
  const ways = await allOf(tx, who.userId), asked = ways.find(way => way.id === id), to = asked && placeOf(asked);
  // What became of it since counts, and that is on the newest row of the same bank or wallet.
  const latest = to && ways.find(way => samePlace(way, to));
  if (!latest) return "missing";
  return latest.refusedAt && !tryAgain ? "refused" : add(tx, who.userId, ways, to, latest, now);
});

/** Yes, this wallet is theirs, on whichever row it is. False when nobody asked about it. */
export const confirmWay = (who: Payer, id: string, clock: Clock) => changing(who, clock, (tx, confirmedAt) => mark(tx, who.userId, id, { confirmedAt }));

/** Where they said they pay tax, which picks the form. */
export const keepTaxPlace = (who: Payer, taxWhere: "us" | "other", clock: Clock) => changing(who, clock, tx =>
  tx.payoutPerson.upsert({ where: { userId: who.userId }, create: { userId: who.userId, taxWhere }, update: { taxWhere }, select: { userId: true } }));

async function keepAnswers(tx: Tx, userId: string, check: PersonAtProvider["check"] | null, tax: TaxFormState | null, now: Date) {
  if (check) await keepCheck(tx, userId, check, now);
  if (!tax) return;
  const old = await tx.payoutPerson.findUnique({ where: { userId }, select: { tax: true } });
  // Pay goes on while a changed form is checked. Once a form is done, only one that has to be fixed stops it.
  if (old?.tax === "done" && tax === "none") return;
  await tx.payoutPerson.upsert({ where: { userId }, create: { userId, tax, taxAt: now }, update: { tax, taxAt: now } });
}
/** Keeps what the provider and the tax company answered. One that could not be asked is null, and what it said last stays. */
export const keepChecks = (who: Payer, check: PersonAtProvider["check"] | null, tax: TaxFormState | null, clock: Clock) =>
  changing(who, clock, (tx, now) => keepAnswers(tx, who.userId, check, tax, now));
/**
 * The same about someone who isn't here, also while their account is closed and waits for its last pay. What became good meanwhile stays,
 * because this answer can be older. A purged account gets no row again.
 */
export const keepChecksFor = (userId: string, check: PersonAtProvider["check"] | null, tax: TaxFormState | null, clock: Clock) => prisma().$transaction(async tx => {
  const held = await tx.$queryRaw<unknown[]>`SELECT id FROM "User" WHERE id = ${userId} AND status <> 'deleted' FOR NO KEY UPDATE`;
  if (!held.length) return;
  const known = await tx.payoutPerson.findUnique({ where: { userId }, select: { check: true, tax: true } });
  await keepAnswers(tx, userId, known?.check === "passed" ? null : check, known?.tax === "done" ? null : tax, new Date(clock.epochMs()));
});

/** What someone wrote in the test form, which is all the memory the fakes have. */
export const keepTestForm = (who: Payer, { check, bank, tax }: { check?: PersonAtProvider["check"]; bank?: NonNullable<PersonAtProvider["bank"]>; tax?: TaxFormState }, clock: Clock) =>
  changing(who, clock, async (tx, now) => {
    const { userId } = who, said = { ...(check && { check, checkAt: now }), ...(tax && { tax, taxAt: now }) };
    await tx.payoutPerson.upsert({ where: { userId }, create: { userId, ...said }, update: said });
    if (!bank) return;
    // The row is the fakes' memory, but a bank that said no stays refused until they press to try it again.
    const ways = await allOf(tx, userId);
    if (!ways.find(way => samePlace(way, { bank: bank.token }))?.refusedAt) await tx.payoutWay.create({ data: { userId, kind: "bank", ...bank, addedAt: after(ways, now) } });
  });
