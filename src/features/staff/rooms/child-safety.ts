import { systemClock } from "../../../lib/clock.ts";
import { servedTypeFor } from "../../../lib/files/content-types.ts";
import { empty, respond } from "../../actions/actions.ts";
import { lockedFile, safetyRows, settleCases } from "../../childsafety/childsafety.ts";
import { GameError } from "../../games/games.ts";
import { lockPicture, picturesUp, returnLocked } from "../../profiles/profiles.ts";
import { may } from "../jobs.ts";
import { heldRows } from "../repository.ts";
import { REPORT_NUMBER, type CaseList, type CaseView, type PutUp } from "./child-safety.browser.ts";
import type { Access, PressRun } from "./shell.ts";

// Child safety (staff spec, section 5.5). The room is the Owner's: its routes ask for the `owner` power, so for anyone else
// none of its addresses exist. Anyone who may decide can lock what a person has up.

const pressOf = ({ staff, userId }: Access) => ({ actorId: userId, job: staff.job, doneAlone: false });

/** Their own can be locked only by someone with nobody else to ask. */
const mayLock = async ({ staff, userId }: Access, account: string) =>
  may(staff.job, staff.ticks, "reports") && (account !== userId || !await heldRows().othersDecide(userId));

/** The photo and banner a person has up, for someone who may lock them. */
export async function putUp(access: Access, account: string): Promise<PutUp[]> {
  if (!await mayLock(access, account)) return [];
  const up = await picturesUp(account);
  return (["photo", "banner"] as const).flatMap(kind => up[kind] ? { kind, key: up[kind] } : []);
}

const STATUS = { done: 204, gone: 409, own: 404, no_file: 422 } as const;

/** Locks the photo or banner this person saw, wherever they saw it. One that was replaced since is `409`. */
export const lockPutUp: PressRun = async (access, { account, kind, key, room, ...rest }, { locals }) => {
  if (Object.keys(rest).length || typeof account !== "string" || typeof key !== "string" || kind !== "photo" && kind !== "banner" ||
    room !== "find" && room !== "reports") return empty(400);
  const limit = await safetyRows().limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  const press = { ...pressOf(access), doneAlone: account === access.userId && await mayLock(access, account) };
  return empty(STATUS[await lockPicture({ ownerId: account, kind, key }, press, room, locals.root.files)]);
};

export async function caseList(): Promise<CaseList> {
  return { now: systemClock.epochMs(), rows: await safetyRows().all() };
}

/** One case, once it is written down that it was opened. A move that stopped halfway is tried again first. */
export async function openedCase(access: Access, id: string, files: Parameters<typeof settleCases>[0]): Promise<CaseView> {
  await settleCases(files, id);
  const found = await safetyRows().open(id, pressOf(access));
  if (!found) throw new GameError("", 404);
  return { ...found, now: systemClock.epochMs() };
}

/** Shows the picture, keeps the tip line's number, or answers that it isn't harm. */
export const answerCase: PressRun = async (access, { do: action, number, ...rest }, { params, locals }) => {
  const id = params.id ?? "", { files } = locals.root, cases = safetyRows(), press = pressOf(access);
  if (Object.keys(rest).length || (number !== undefined) !== (action === "report")) return empty(400);
  if (action !== "show" && action !== "report" && action !== "not-harm") return empty(400);
  if (action === "report" && !(typeof number === "string" && REPORT_NUMBER.test(number))) return empty(400);
  const limit = await cases.limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  if (action === "report") return empty(await cases.report(id, number as string, press) ? 204 : 409);
  if (action === "not-harm") {
    const result = await returnLocked(id, press, files);
    return result === "gone" ? empty(409) : Response.json({ result });
  }
  const places = await cases.show(id, press);
  if (!places) return empty(409);
  const file = await lockedFile(files, places);
  // `staffPress` makes every answer `private, no-store`.
  return file ? new Response(file.body, { headers: { "content-type": servedTypeFor(file.key).contentType, "x-content-type-options": "nosniff" } }) : empty(422);
};
