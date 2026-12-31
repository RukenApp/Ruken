import { placeOf } from "../../lib/server/rate-limit.ts";
import { CODE_LIFETIME_MS, KEY_UNUSED_DAYS } from "../../lib/account-rules.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickComputersWords } from "../../lib/words/computers/index.ts";
import { createHash, randomBytes } from "node:crypto";
import type { Clock } from "../../lib/clock.ts";
import {
  type AccountDatabase,
  saveComputerRequest,
  deleteOldestExpired,
  computerRequest,
  dropComputerRequest,
  saveComputerAnswer,
  exchangeComputerKey,
  computerByHash,
  touchComputer,
  setComputerName,
  saveHelperAnswer,
  exchangeHelperKey,
  helperByHash,
  saveHelperKey,
  lockComputers,
} from "./repository.ts";
import { KEY_NAME_MAX, type Scope } from "./helper-keys.ts";
import type { TeamRole } from "./teams.ts";
import type { Place } from "../../lib/server/root.ts";
import type { RateLimiter } from "../../lib/server/rate-limit.ts";

// Computers a maker lets act for them (`npx @ruken/cli sign-in`). The terminal asks for a code, the maker presses Yes on
// Ruken, and the terminal collects a key. The key is kept here only as its SHA-256, so a copy of the table opens
// nothing. Everything about who may do what lives in the routes under /api/v1; this file only knows keys and codes.

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** A code works for ten minutes, and for one Yes. */
export { CODE_LIFETIME_MS } from "../../lib/account-rules.ts";
/** A key not used for 90 days stops working. */
export { KEY_UNUSED_DAYS } from "../../lib/account-rules.ts";
/** The most computers one maker can have. */
export const MAX_COMPUTERS = 20;
/** The name a computer gives itself is cut to this. */
const NAME_MAX = 60;

const START_PER_ADDRESS = { max: 10, windowMs: HOUR_MS } as const;
const FINISH_PER_CODE = { max: 1, windowMs: 5_000 } as const;
const WRONG_CODES_PER_ADDRESS = { max: 5, windowMs: 10 * MINUTE_MS } as const;
const YES_PER_MAKER = { max: 20, windowMs: HOUR_MS } as const;

const cli = pickComputersWords();
/** The page that lets a computer in is in the person's language. What the terminal says, and a name we keep, are in English. */
const page = inAsked(pickComputersWords);
export const WORDS = {
  tooManyStarts: "Too many tries. Wait a while and try again.",
  slowDown: "Slow down. Wait 5 seconds and ask again.",
  wrongCode: "That code isn't right. Run `npx @ruken/cli sign-in` again.",
  tooManyWrongCodes: cli.problem.too_many_wrong,
  codeRanOut: "That code ran out. Run `npx @ruken/cli sign-in` again.",
  pressedNo: "You pressed No on Ruken. Run `npx @ruken/cli sign-in` again if you want to try again.",
  tooManyComputers: cli.problem.too_many_computers,
  tooManyKeys: cli.problem.too_many_keys,
  tooManyYes: cli.problem.limited,
  signInAgain: "Sign in again: npx @ruken/cli sign-in",
  letInAgain:
    "This computer was let in before it could use your own Ruken, like your inbox and library. Let it in again: npx @ruken/cli sign-in",
} as const;

/**
 * From when a computer that is let in may act for its person as a player: read their inbox, library and friends, and post as them. The page that
 * lets one in says so from then on, and a code lives for ten minutes, so this is at least ten minutes after that page went live.
 */
export const PLAYER_KEYS_SINCE = "2026-12-31T00:00:00Z";
/** Whether a computer that was let in then may. One from before was let in by a page that spoke of games alone, and its person lets it in again. */
export const keyPlays = (production: boolean, letInAt: Date, since = PLAYER_KEYS_SINCE) =>
  !production || letInAt >= new Date(since);

// No I, O, 0 or 1: nobody mistakes one for another when reading a code off a screen.
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
/** Four letters, a hyphen, four letters. */
const CODE_SHAPE = /^[A-HJ-NP-Z]{4}-[A-HJ-NP-Z]{4}$/;

export function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function randomLetters(count: number): string {
  let letters = "";
  while (letters.length < count) {
    // A byte under 240 is spread evenly over 24 letters; the rest are thrown away so no letter is likelier.
    for (const byte of randomBytes(count * 2)) {
      if (byte < 240 && letters.length < count) letters += CODE_LETTERS.charAt(byte % CODE_LETTERS.length);
    }
  }
  return letters;
}

const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";

/** 32 random bytes as base32 text: 52 characters. */
function base32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32.charAt((value >>> (bits - 5)) & 31);
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32.charAt((value << (5 - bits)) & 31);
  return out;
}

export function makeKey(): string {
  return `rk_${base32(randomBytes(32))}`;
}

/** What is typed or pasted, as a code written one way: upper case, with the hyphen. */
export function cleanCode(typed: string): string | null {
  const letters = typed.replace(/[\s-]/g, "").toUpperCase();
  if (letters.length !== 8) return null;
  const code = `${letters.slice(0, 4)}-${letters.slice(4)}`;
  return CODE_SHAPE.test(code) ? code : null;
}

export interface ComputerDeps {
  readonly prisma: AccountDatabase;
  readonly clock: Clock;
  readonly limiter: RateLimiter;
}

// ---- Where a request came from ----------------------------------------------------------------------------------

/** A place as words: "Lisbon, Portugal", "Portugal", or "somewhere we can't tell". */
export function placeWords(place: Place): string {
  if (place.country === null && place.city === null) return page.somewhere;
  return [place.city, place.country].filter((part): part is string => part !== null).join(", ");
}

/**
 * The warning shown above the Yes button when the computer asked from one place and the browser answers from another,
 * or null. A place with nothing known on either side never warns: there is nothing to compare.
 */
export function placeWarning(startedFrom: Place, here: Place): string | null {
  const unknown = (place: Place) => place.city === null && place.country === null;
  if (unknown(startedFrom) || unknown(here)) return null;
  const sameCountry = startedFrom.country === here.country;
  // A city is compared only when both sides know one.
  const sameCity = startedFrom.city === null || here.city === null || startedFrom.city === here.city;
  if (sameCountry && sameCity) return null;
  return page.warning(placeWords(here));
}

function placeOfJson(json: string | null): Place {
  if (json === null) return { city: null, country: null };
  try {
    const parsed = JSON.parse(json) as { city?: unknown; country?: unknown };
    return {
      city: typeof parsed.city === "string" ? parsed.city : null,
      country: typeof parsed.country === "string" ? parsed.country : null,
    };
  } catch {
    return { city: null, country: null };
  }
}

// ---- Signing in --------------------------------------------------------------------------------------------------

export type StartResult =
  { ok: true; code: string; deviceSecret: string; expiresAt: Date } | { ok: false; status: 429; problem: string };

/** Makes a code for a computer that wants in. At most 10 an hour from one address. */
export async function startSignIn(
  deps: ComputerDeps,
  input: { name: string; startedFrom: Place; clientAddress: string },
): Promise<StartResult> {
  const { prisma, clock, limiter } = deps;
  if (!(await limiter.hit(`api:computer-start:${placeOf(input.clientAddress)}`, START_PER_ADDRESS)).allowed) {
    return { ok: false, status: 429, problem: WORDS.tooManyStarts };
  }
  const now = clock.epochMs();
  await deleteOldestExpired(deps, 10);

  const deviceSecret = randomBytes(24).toString("hex");
  const expiresAt = new Date(now + CODE_LIFETIME_MS);
  // Eight letters from 24 collide rarely; a collision tries another code.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = `${randomLetters(4)}-${randomLetters(4)}`;
    try {
      await saveComputerRequest(prisma, {
        code,
        deviceSecretHash: sha256(deviceSecret),
        name: input.name.trim().slice(0, NAME_MAX) || cli.defaultName,
        startedFrom: JSON.stringify(input.startedFrom),
        createdAt: new Date(now),
        expiresAt,
      });
      return { ok: true, code, deviceSecret, expiresAt };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new Error("could not make a sign-in code");
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

/** What the Yes screen shows about a code. */
export interface SignInAsked {
  code: string;
  name: string;
  startedFrom: Place;
  /** Whole seconds since the computer asked. */
  secondsAgo: number;
}

export type LookResult =
  { found: true; asked: SignInAsked } | { found: false; reason: "wrong" | "ran_out" | "answered" | "too_many_wrong" };

/**
 * Looks up the code a maker typed or followed a link with. A wrong code is counted against the address, and 5 wrong ones
 * refuse it for 10 minutes. A code the computer has already been answered on cannot be answered twice.
 */
export async function lookAtSignIn(deps: ComputerDeps, typed: string, clientAddress: string): Promise<LookResult> {
  const { prisma, clock, limiter } = deps;
  const wrongKey = `api:computer-wrong-code:${placeOf(clientAddress)}`;
  if ((await limiter.count(wrongKey, WRONG_CODES_PER_ADDRESS)) >= WRONG_CODES_PER_ADDRESS.max) {
    return { found: false, reason: "too_many_wrong" };
  }
  const code = cleanCode(typed);
  const row = code === null ? null : await computerRequest(prisma, code);
  if (row === null) {
    await limiter.hit(wrongKey, WRONG_CODES_PER_ADDRESS);
    return { found: false, reason: "wrong" };
  }
  const now = clock.epochMs();
  if (row.expiresAt.getTime() <= now) {
    await dropComputerRequest(prisma, row.id);
    return { found: false, reason: "ran_out" };
  }
  if (row.answer !== null) return { found: false, reason: "answered" };
  return {
    found: true,
    asked: {
      code: row.code,
      name: row.name,
      startedFrom: placeOfJson(row.startedFrom),
      secondsAgo: Math.max(0, Math.floor((now - row.createdAt.getTime()) / 1000)),
    },
  };
}

export type AnswerResult =
  "yes" | "no" | "wrong" | "ran_out" | "answered" | "too_many_computers" | "limited" | "too_many_keys" | "no_role";

/** The maker presses Yes or No on a code. Only the first answer counts. */
export async function answerSignIn(
  deps: ComputerDeps,
  /** With `as` the computer may only act for that maker with that role. Without it, it may do all they can. */
  input: { code: string; userId: string; yes: boolean; as?: { makerId: string; role: TeamRole } | null },
): Promise<AnswerResult> {
  const { prisma, clock, limiter } = deps;
  if (!(await limiter.hit(`api:computer-yes:${input.userId}`, YES_PER_MAKER)).allowed) return "limited";
  const code = cleanCode(input.code);
  const row = code === null ? null : await computerRequest(prisma, code);
  if (row === null) return "wrong";
  if (row.expiresAt.getTime() <= clock.epochMs()) return "ran_out";
  if (row.answer !== null) return "answered";
  if (input.yes && input.as) return saveHelperAnswer(prisma, clock, row.id, { userId: input.userId, ...input.as });
  // Under the maker's lock, so the count and the Yes cannot be split by another Yes. A Yes that has not been
  // collected yet is a computer on its way, so it counts too.
  return saveComputerAnswer(prisma, clock, row.id, input, MAX_COMPUTERS);
}

export type FinishResult =
  | { status: "waiting" }
  | { status: "slow"; problem: string }
  | { status: "gone"; problem: string }
  | { status: "no"; problem: string }
  | { status: "yes"; key: string; userId: string };

/** The terminal asks whether Yes was pressed. It needs the code and the secret only it holds. */
export async function finishSignIn(
  deps: ComputerDeps,
  input: { code: string; deviceSecret: string },
): Promise<FinishResult> {
  const { prisma, clock, limiter } = deps;
  const code = cleanCode(input.code);
  if (code === null) return { status: "gone", problem: WORDS.wrongCode };
  if (!(await limiter.hit(`api:computer-finish:${code}`, FINISH_PER_CODE)).allowed) {
    return { status: "slow", problem: WORDS.slowDown };
  }
  const row = await computerRequest(prisma, code);
  // The wrong secret is answered as a wrong code, so knowing a code alone says nothing.
  if (row === null || row.deviceSecretHash !== sha256(input.deviceSecret)) {
    return { status: "gone", problem: WORDS.wrongCode };
  }
  if (row.expiresAt.getTime() <= clock.epochMs()) {
    await dropComputerRequest(prisma, row.id);
    return { status: "gone", problem: WORDS.codeRanOut };
  }
  if (row.answer === null) return { status: "waiting" };
  if (row.answer === "role" && row.helperOfId && row.makerId && row.role) {
    const { helperOfId, makerId, role } = row,
      key = makeKey();
    const result = await exchangeHelperKey(prisma, clock, { ...row, helperOfId, makerId, role }, sha256(key));
    return result === "saved"
      ? { status: "yes", key, userId: helperOfId }
      : result === "full"
        ? { status: "no", problem: WORDS.tooManyKeys }
        : { status: "gone", problem: WORDS.wrongCode };
  }
  if (row.answer === "no" || row.userId === null) {
    await dropComputerRequest(prisma, row.id);
    return { status: "no", problem: WORDS.pressedNo };
  }

  const userId = row.userId;
  // Under the maker's lock: a password change or deletion that comes first has already removed this row, and one that
  // comes after waits until the key is made and then removes it.
  const key = makeKey();
  const result = await exchangeComputerKey(prisma, row.id, userId, row.name, sha256(key), clock, MAX_COMPUTERS);
  if (result === "gone") return { status: "gone", problem: WORDS.wrongCode };
  if (result === "full") return { status: "no", problem: WORDS.tooManyComputers };
  return { status: "yes", key, userId };
}

// ---- Reading a key -----------------------------------------------------------------------------------------------

/** Who a request with this `Authorization` header is: the person, the key's id, when it was made and what it is kept to, or null. No `scope` is a computer that may do all they can. */
export async function readKey(
  deps: ComputerDeps,
  authorization: string | null,
): Promise<{ userId: string; keyId: string; letInAt: Date; scope: Scope | null } | null> {
  const key = /^Bearer (rk_[a-z2-7]{52})$/.exec(authorization ?? "")?.[1];
  if (key === undefined) return null;
  const now = deps.clock.epochMs();
  const row = await computerByHash(deps.prisma, sha256(key), new Date(now));
  if (row === null) return helperByHash(deps.prisma, deps.clock, sha256(key));
  // The same test a session gets (handle.ts): only an active account. Using a key never restores a deleted account.
  // A suspended one is refused too. Its key is kept, and works again once the suspension ends.
  if (row.user.status !== "active" || row.user.holds.length > 0) return null;
  if (row.lastUsedAt.getTime() < now - KEY_UNUSED_DAYS * DAY_MS) return null;
  // Written at most once an hour: a busy computer does not write on every request.
  if (row.lastUsedAt.getTime() < now - HOUR_MS) {
    await touchComputer(deps.prisma, row.id, new Date(now - HOUR_MS), new Date(now));
  }
  return { userId: row.userId, keyId: row.id, letInAt: row.createdAt, scope: null };
}

// ---- Keys with a role ------------------------------------------------------------------------------------------------

/** Makes one key on the site, for a script or an AI helper on another computer. It is shown this once. */
export async function makeHelperKey(
  { prisma, clock, limiter }: ComputerDeps,
  input: { userId: string; makerId: string; role: TeamRole; name: string },
) {
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name) return { problem: "name" as const };
  if (name.length > KEY_NAME_MAX) return { problem: "long" as const };
  if (!(await limiter.hit(`api:computer-yes:${input.userId}`, YES_PER_MAKER)).allowed)
    return { problem: "many" as const };
  const key = makeKey();
  const saved = await prisma.$transaction(async tx => {
    await lockComputers(tx, input.userId);
    return saveHelperKey(tx, clock, { ...input, name, keyHash: sha256(key) });
  });
  return saved === "saved" ? { key } : { problem: saved };
}

// ---- Your computers ----------------------------------------------------------------------------------------------

export interface ComputerRow {
  id: string;
  name: string;
  createdAt: Date;
  lastUsedAt: Date;
}

/** Renames one of the maker's own computers. Returns false when it is not theirs or the name is empty. */
export async function renameComputer(deps: ComputerDeps, userId: string, id: string, name: string): Promise<boolean> {
  const cleaned = name.trim().slice(0, NAME_MAX);
  if (cleaned === "") return false;
  const done = await setComputerName(deps.prisma, userId, id, cleaned);
  return done.count > 0;
}

export { computersOf, removeComputer, removeAllComputers } from "./repository.ts";
