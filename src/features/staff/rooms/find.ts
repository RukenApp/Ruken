import { systemClock } from "../../../lib/clock.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { accountsOf, selvesOf, shownAs, standing, typedNumber, type Viewer } from "../../accounts/accounts.ts";
import { empty, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import type { Refunds } from "../../membership/membership.ts";
import { recordLines } from "../../record/record.ts";
import { ownedExtras } from "../../store/store.ts";
import { may, roomAddress } from "../jobs.ts";
import {
  facesInList,
  findByPhone,
  findByWords,
  keepNote,
  openAccount,
  takeLook,
  takePhone,
  takeWhy,
  underWhy,
} from "../repository.ts";
import {
  NOTE_LONGEST,
  PHONE_SIGNS,
  WHYS,
  type AccountView,
  type Details,
  type FindView,
  type Found,
  type Note,
} from "./find.browser.ts";
import { putUp } from "./child-safety.ts";
import { seeing } from "./record.ts";
import { refundRoom } from "./refunds.ts";
import { standingOf } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell: words, details } = pickStaffWords("en");
/** The longest thing Look up reads. The rest is left off. */
const LONGEST = 80;
const LATELY = 5;

/** Stops here once this person has looked too often in the last minute. */
async function look({ userId }: Access) {
  if (!(await takeLook(userId)).allowed) throw new GameError(words.limited, 429);
}

/** The whole number that was typed, or null when it is not one. Seven digits or more, and nothing but a number's signs. */
function numberIn(typed: string): string | null {
  const digits = typed.replace(/\D/g, "");
  if (digits.length < 7 || !PHONE_SIGNS.test(typed)) return null;
  const plain = (typed.trimStart().startsWith("+") ? "+" : "") + digits;
  return typedNumber("US", plain) ?? "+" + digits.replace(/^(?:00|011)/, "");
}

/** A name, or the last part of a ruken.io address, without its @. */
const termIn = (typed: string) =>
  typed
    .replace(/^(?:https?:\/\/)?(?:www\.)?ruken\.io\/(?:g\/)?([^/?#]*).*$/i, "$1")
    .replace(/^@/, "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** Who this person looked at lately, newest first and each once. */
export async function findRoom({ userId }: Access): Promise<FindView> {
  const looks = await recordLines({ see: { own: userId }, show: "look_ups", any: { actions: ["account.open"] } });
  const lately = new Map<string, FindView["lately"][number]>();
  for (const { subjectId, subjectName, at } of looks?.lines ?? [])
    if (subjectId && subjectName && !lately.has(subjectId))
      lately.set(subjectId, { id: subjectId, name: subjectName, at });
  return { now: systemClock.epochMs(), lately: [...lately.values()].slice(0, LATELY) };
}

/** Looks for what was typed. It comes in the body and is never answered back, so no address or log holds it. */
export const lookFor: PressRun = async (access, { q }) => {
  // Postgres takes no NUL in text.
  if (typeof q !== "string" || q.includes("\0")) return empty(400);
  const typed = q.slice(0, LONGEST).trim(),
    number = numberIn(typed),
    term = termIn(typed);
  if (!number && !term) return empty(400);
  await look(access);
  if (number && !(await takePhone(access.userId)).allowed) throw new GameError(words.limited, 429);
  const found = number ? await findByPhone(number, access.staff) : await findByWords(term, access.staff);
  if (!found) return empty(404);
  const ids = found.people.map(({ id }) => id);
  // What the card that puts someone on staff shows of them.
  const adding = may(access.staff.job, access.staff.ticks, "staff_room")
    ? { strikes: await standing().counting(ids), faces: await facesInList(ids, access.userId) }
    : null;
  const people = adding
    ? found.people.map(person => ({
        ...person,
        strikeCount: adding.strikes.get(person.id) ?? 0,
        photo: adding.faces(person.id),
      }))
    : found.people;
  return Response.json({ by: number ? "phone" : "words", people, games: found.games } satisfies Found);
};

/** May say the law is why. */
export const lawful = ({ staff }: Access) => staff.job === "owner" || staff.job === "lead";

/** Opens an account, which is a look and is written down. */
export async function accountRoom(access: Access, id: string, refunds: Refunds, sells: boolean): Promise<AccountView> {
  await look(access);
  const { staff, userId } = access,
    can = (power: Parameters<typeof may>[2]) => may(staff.job, staff.ticks, power);
  const account = await openAccount(id, staff);
  if (!account) throw new GameError("", 404);
  const everyones = can("record_all"),
    checks = can("to_check"),
    bought = (await ownedExtras(id)).length;
  return {
    ...account,
    now: systemClock.epochMs(),
    own: (await selvesOf(userId)).includes(id),
    solo: staff.solo,
    law: lawful(access),
    everyones,
    games: account.games.map(({ id, name, slug, state }) => ({
      id,
      name,
      state,
      // The case screen has no page for a game nobody has sent, or one that was taken down.
      href:
        checks && state !== "draft" && state !== "taken_down"
          ? `${roomAddress("games")}/${slug}`
          : state === "live"
            ? "/g/" + slug
            : null,
    })),
    standing: await standingOf(access, id),
    strikes: can("reports"),
    lifts: can("lift"),
    refund: await refundRoom(access, id, refunds),
    extras: bought || sells ? bought : null,
    decide: can("reports") ? roomAddress("reports") : null,
    pictures: await putUp(access, id),
    owner: staff.job === "owner",
    happened: await happenedTo(access, id),
  };
}

/** What staff did about an account, newest first. Its page reads it again after a press, which opens nothing, so no look is written down. */
export async function happenedTo(access: Access, id: string): Promise<AccountView["happened"]> {
  const record = await recordLines({ see: seeing(access), show: "presses", about: { kind: "account", id } });
  return record!.lines.map(({ id, action, room, actorName, at }) => ({ id, action, room, by: actorName, at }));
}

/** Shows a member's phone number, where they sign in and which extras they bought, once it is written down why. */
export const showDetails: PressRun = async (access, fields, { locals, params }) => {
  const why = WHYS.find(one => one === fields.why),
    id = params.id ?? "";
  if (!why || Object.keys(fields).length !== 1) return empty(400);
  if (why === "law" && !lawful(access)) return empty(404);
  if (!(await takeWhy(access.userId)).allowed) throw new GameError(words.limited, 429);
  const shown = await underWhy(
    id,
    access.staff,
    { why: details.why[why], detail: { why } },
    async (tx, phone, email): Promise<Details> => {
      // Nobody is "here" on someone else's list, so it is asked with no session.
      const sessions = await accountsOf(locals.root, tx as Parameters<typeof accountsOf>[1]).sessions({
        userId: id,
        sessionId: "",
      } as Viewer);
      return {
        phone: phone && shownAs(phone),
        ...(email && { email }),
        extras: (await ownedExtras(id, tx)).map(({ name }) => name),
        places: sessions.map(({ id, device, place, when }) => ({ id, device, place, at: when.toISOString() })),
      };
    },
  );
  return shown ? Response.json(shown) : empty(404);
};

/** Keeps a note about an account. Only staff see it, and nothing changes or deletes one. */
export const addNote: PressRun = async (access, { account, words: typed, ...rest }, { request }) => {
  if (typeof account !== "string" || typeof typed !== "string" || typed.includes("\0") || Object.keys(rest).length)
    return empty(400);
  const said = typed.trim();
  if (!said) return empty(400);
  if (said.length > NOTE_LONGEST) throw new GameError(words.tooLong(NOTE_LONGEST), 400);
  // Nobody writes about themselves, or about a studio of theirs.
  if ((await selvesOf(access.userId)).includes(account)) return empty(404);
  await look(access);
  return keyed(request, async id => {
    const kept = await keepNote(id, account, said, access.staff);
    return typeof kept === "number" ? kept : { result: { id, by: access.viewer.name, ...kept } satisfies Note };
  });
};
