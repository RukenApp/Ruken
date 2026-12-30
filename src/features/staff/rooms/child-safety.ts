import { systemClock } from "../../../lib/clock.ts";
import { servedTypeFor } from "../../../lib/files/content-types.ts";
import { validHandle } from "../../accounts/accounts.ts";
import { empty, respond } from "../../actions/actions.ts";
import {
  fanDestination,
  isGameFile,
  lockedFile,
  lockFanPost,
  lockGameFile,
  reportFanPost,
  reportGameFile,
  returnFanClip,
  returnGameFile,
  safetyRows,
  settleCases,
} from "../../childsafety/childsafety.ts";
import { GameError, isClipKey, PICTURE_KEY } from "../../games/games.ts";
import {
  isPost,
  lockPost,
  mayLockPosts,
  reportWords,
  restOfFanLook,
  returnWords,
  wordsCase,
} from "../../looks/looks.ts";
import { lockPicture, picturesUp, reportedPage, reportLocked, returnLocked } from "../../profiles/profiles.ts";
import { namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { REPORT_NUMBER, type CaseList, type CaseView, type MayLock, type PutUp } from "./child-safety.browser.ts";
import { ownFor, pressOf } from "./record.ts";
import { standingOf } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

// Child safety (staff spec, section 5.5). The room is the Owner's: its routes ask for the `owner` power, so for anyone else
// none of its addresses exist. Anyone who may decide can lock what a person has up, what they wrote in a post, and what is in their game.

/** Whether someone may lock what this account put on Ruken. Their own only with nobody else to ask. */
export async function mayLock(access: Pick<Access, "staff" | "power">, account: string): Promise<MayLock> {
  const { job, ticks } = access.staff;
  if (!may(job, ticks, "reports") || (await ownFor(access, { writer: account, reporters: [] }, ["reports"])))
    return null;
  return job === "owner" ? "owner" : "yes";
}

/** The photo and banner a person has up, for someone who may lock them. */
export async function putUp(access: Pick<Access, "staff" | "power">, account: string): Promise<PutUp[]> {
  if (!(await mayLock(access, account))) return [];
  const up = await picturesUp(account);
  return (["photo", "banner"] as const).flatMap(kind => (up[kind] ? { kind, key: up[kind] } : []));
}

const STATUS = { done: 204, waits: 202, gone: 409, changed: 409, own: 404, off: 404, no_file: 422 } as const;

/**
 * Locks the photo or banner this person saw, wherever they saw it. One that was replaced since is `409`. An account page says
 * whose it is by the account, and a reported page by its address.
 */
const lockPutUp: PressRun = async (access, { account, page, kind, key, room, ...rest }, { locals }) => {
  if (
    Object.keys(rest).length ||
    typeof key !== "string" ||
    (kind !== "photo" && kind !== "banner") ||
    (room !== "find" && room !== "reports")
  )
    return empty(400);
  const [whose, other] = room === "find" ? [account, page] : [page, account];
  if (typeof whose !== "string" || other !== undefined) return empty(400);
  const limit = await safetyRows().limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  const ownerId = room === "find" ? whose : validHandle(whose) ? (await reportedPage(whose))?.userId : undefined;
  return empty(
    STATUS[
      ownerId === undefined
        ? "gone"
        : await lockPicture({ ownerId, kind, key }, pressOf(access), room, locals.root.files)
    ],
  );
};

/** What a person can lock by its words. A page's address can't be hidden, so it has no such press. */
const isWritten = (kind: unknown) =>
  isPost(kind) || kind === "message" || kind === "name" || kind === "line" || kind === "link" ? kind : null;
/**
 * Locks the post, the message, the name, the line or the link this person read, in Held or on a report. One whose words have changed since, that was
 * deleted, or that the Owner has already is `409`. `202` is one that is hidden, and that the Owner gets once our store can keep its words. `404`: nobody
 * can lock one yet.
 */
const lockWritten: PressRun = async (access, { kind: said, id, version, room, ...rest }, { locals }) => {
  const kind = isWritten(said);
  if (
    Object.keys(rest).length ||
    !kind ||
    typeof id !== "string" ||
    !/^[a-z0-9]{1,64}$/.test(id) ||
    typeof version !== "string" ||
    (room !== "held" && room !== "reports")
  )
    return empty(400);
  const limit = await safetyRows().limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  return empty(STATUS[await lockPost({ kind, thingId: id, version }, pressOf(access), room, locals.root)]);
};

/**
 * Locks the clip or the picture this person saw in a game, in To check or on a report. One that isn't in the game any more is `409`.
 * A clip can take a while to move, and nobody is served it or a size of it meanwhile, so that is done after the answer. `404` until staff can lock a post:
 * the Privacy page says nothing yet of what this keeps either.
 */
const lockInGame: PressRun = async (access, { file, room, ...rest }, { locals }) => {
  if (
    Object.keys(rest).length ||
    typeof file !== "string" ||
    (!isClipKey(file) && !PICTURE_KEY.test(file)) ||
    (room !== "games" && room !== "reports")
  )
    return empty(400);
  const limit = await safetyRows().limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  if (!mayLockPosts(locals.root.looks)) return empty(STATUS.off);
  const locked = await lockGameFile(file, pressOf(access), room);
  if (locked.result === "done") locals.root.runInBackground(() => settleCases(locals.root.files, locked.caseId));
  return empty(STATUS[locked.result]);
};

const lockCreator: PressRun = async (access, { post, round, ...rest }, { locals }) => {
  if (
    Object.keys(rest).length ||
    typeof post !== "string" ||
    !/^[a-z][a-z0-9]{23}$/.test(post) ||
    (round !== null && (typeof round !== "number" || !Number.isSafeInteger(round) || round < 1))
  )
    return empty(400);
  if (access.staff.job !== "owner" && !mayLockPosts(locals.root.looks)) return empty(404);
  const limit = await safetyRows().limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  return empty(STATUS[await lockFanPost(post, round, pressOf(access), locals.root)]);
};

/** Locks what could harm a child where this person saw it: what somebody has up, what they wrote, or what is in their game. */
export const lockSeen: PressRun = (access, fields, event) =>
  ("post" in fields ? lockCreator : "file" in fields ? lockInGame : isWritten(fields.kind) ? lockWritten : lockPutUp)(
    access,
    fields,
    event,
  );

export async function caseList(): Promise<CaseList> {
  return { now: systemClock.epochMs(), rows: await safetyRows().all() };
}

/** One case, once it is written down that it was opened. A move that stopped halfway is tried again first. Nothing is cleared. */
export async function openedCase(
  access: Access,
  id: string,
  root: Pick<App.Locals["root"], "files" | "looks">,
): Promise<CaseView> {
  await settleCases(root.files, id);
  const found = await safetyRows().open(id, pressOf(access));
  if (!found) throw new GameError("", 404);
  const there = (await namesOf([found.uploaderId]))(found.uploaderId) !== null;
  const creator = found.kind === "fan_clip" || found.stream;
  return {
    ...found,
    ...(creator && { destination: await fanDestination(id, restOfFanLook) }),
    post: creator ? null : await wordsCase(id, root),
    now: systemClock.epochMs(),
    standing: there ? await standingOf(access, found.uploaderId) : null,
  };
}

/**
 * Shows the picture, the clip or the words, keeps the tip line's number, or answers that it isn't harm. That last one says whether
 * their page, the post, or its place in the game was shown as `gone`, because it decides what happens. A tab from before it was asked
 * for is refused, and so is someone who never opened what they answer about.
 */
export const answerCase: PressRun = async (access, { do: action, number, gone, ...rest }, { params, locals }) => {
  const id = params.id ?? "",
    { files } = locals.root,
    cases = safetyRows(),
    by = pressOf(access);
  if (Object.keys(rest).length || (number !== undefined) !== (action === "report")) return empty(400);
  if (action !== "show" && action !== "report" && action !== "not-harm") return empty(400);
  if (action === "not-harm" ? typeof gone !== "boolean" : gone !== undefined) return empty(400);
  if (action === "report" && !(typeof number === "string" && REPORT_NUMBER.test(number))) return empty(400);
  const limit = await cases.limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  const about = await cases.kind(id);
  if (action === "report") return empty(STATUS[await reported(about, id, number as string, by, locals.root)]);
  if (action === "not-harm") {
    const result = await returned(about, id, gone as boolean, by, locals.root);
    if (result === "already" || result === "unseen") return Response.json({ result }, { status: 409 });
    return result === "changed" || result === "gone" || result === "off"
      ? empty(STATUS[result])
      : Response.json({ result });
  }
  return showCase(id, about, files, by);
};

type About = Awaited<ReturnType<ReturnType<typeof safetyRows>["kind"]>>;
type By = ReturnType<typeof pressOf>;
type Root = App.Locals["root"];
const isCreators = (about: About) => about === "fan_clip" || about === "stream";

/** Keeps the tip line's number, by what the case is about. */
function reported(about: About, id: string, number: string, by: By, root: Root) {
  if (about === "words") return reportWords(id, number, by, root);
  return (isCreators(about) ? reportFanPost : isGameFile(about) ? reportGameFile : reportLocked)(
    id,
    number,
    by,
    root.files,
  );
}

/** Puts back what wasn't harm, by what the case is about. */
function returned(about: About, id: string, gone: boolean, by: By, root: Root) {
  if (isCreators(about)) return returnFanClip(id, gone, by, root, restOfFanLook);
  if (about === "words") return returnWords(id, gone, by, root);
  return (isGameFile(about) ? returnGameFile : returnLocked)(id, gone, by, root.files);
}

/** What a locked file is served as. A .webm or .mov upload may have only its largest MP4 left when it was locked. */
async function typeOf(key: string, about: About, files: Root["files"]) {
  const type = servedTypeFor(key).contentType;
  if (about !== "fan_clip" || !/\.(mov|webm)$/.test(key)) return type;
  const header = await files.get(key, { offset: 0, length: 12 });
  if (!header) return type;
  const brand = new TextDecoder().decode(await new Response(header.body).arrayBuffer()).slice(4, 12);
  return brand.startsWith("ftyp") && brand !== "ftypqt  " ? "video/mp4" : type;
}

async function showCase(id: string, about: About, files: Root["files"], by: By) {
  const cases = safetyRows();
  const places = await cases.places(id);
  if (!places) return empty(STATUS.gone);
  // Only what opens is written down as shown: nobody may say "not harm" about what they couldn't see.
  const file = await lockedFile(files, places);
  if (!file) return empty(STATUS.no_file);
  try {
    const type = await typeOf(file.key, about, files);
    const shown = await cases.show(id, by);
    if (shown !== "done") {
      await file.body.cancel().catch(() => {});
      return empty(STATUS[shown]);
    }
    // `staffPress` makes every answer `private, no-store`.
    return new Response(file.body, { headers: { "content-type": type, "x-content-type-options": "nosniff" } });
  } catch (error) {
    await file.body.cancel().catch(() => {});
    throw error;
  }
}
