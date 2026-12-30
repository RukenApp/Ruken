import { systemClock } from "../../../lib/clock.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { empty, respond } from "../../actions/actions.ts";
import { answerHeldClip, heldClips, PERSON_WHY } from "../../creators/creators.ts";
import { selvesOf } from "../../accounts/accounts.ts";
import { GameError } from "../../games/games.ts";
import { mayLockPosts } from "../../looks/looks.ts";
import { lockHeld, REFUSAL_REASONS, refuseHeld, showHeld } from "../../profiles/profiles.ts";
import { findingsOf } from "../../record/record.ts";
import { viewOf } from "../finding.ts";
import {
  decideHidden,
  decideLabel,
  decideMessage,
  decidePicture,
  DOWN_REASONS,
  flagged,
  heldRows,
  keepSeen,
  sawHidden,
  type HeldKind,
  type LabelCall,
} from "../repository.ts";
import type { Flagged, HeldQueue, HeldSaid, HeldShow } from "./held.browser.ts";
import { hiddenQueue } from "./ai.ts";
import { careQueue, decideCare } from "./care.ts";
import { ownFor, pressOf } from "./record.ts";
import { accountOf } from "./reports.ts";
import type { Access, PressRun } from "./shell.ts";

const KINDS: Record<HeldShow, readonly HeldKind[]> = {
  everything: ["photo", "banner", "link"],
  pictures: ["photo", "banner"],
  links: ["link"],
  posts: [],
};
/** The codes the checks answer with. One that isn't here says nothing on the card. */
const SAID = new Map<string, HeldSaid>([
  ["slow", "slow"],
  ["short_link", "short"],
  ["punycode", "letters"],
  ["looks_like_ruken", "looksLikeUs"],
  ["unsafe_site", "unsafe"],
  ...["not_an_address", "not_https", "login", "ip_address", "port"].map(code => [code, "address"] as const),
]);

function placeOf(cursor: string | null) {
  if (cursor === null) return null;
  const [, date = "", id = ""] = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)_([a-z0-9]{1,64})$/.exec(cursor) ?? [];
  const at = new Date(date);
  if (Number.isNaN(at.getTime())) throw new GameError(pickMakerWords("en").checks.action);
  return { at, id };
}

/** What our AI asks a person, the most serious first. The pictures and the links have a filter of their own, and the rest go with the posts. */
async function flaggedQueue(access: Access, show: HeldShow): Promise<Flagged> {
  const all = await flagged(),
    { more } = all,
    { posts, floods } = show === "links" || show === "pictures" ? { posts: [], floods: [] } : all;
  const labels = all.labels.filter(
    ({ kind, picture }) =>
      show === "everything" || show === (picture ? "pictures" : kind === "link" ? "links" : "posts"),
  );
  return {
    more,
    posts: await Promise.all(
      posts.map(async ({ at, changedAt, whose, ...post }) => ({
        ...post,
        since: at.toISOString(),
        version: changedAt.toISOString(),
        own: await ownFor(access, whose),
      })),
    ),
    labels: await Promise.all(
      labels.map(async ({ at, changedAt, whose, ...card }) => ({
        ...card,
        since: at.toISOString(),
        version: changedAt.toISOString(),
        account: accountOf(access, whose),
        own: await ownFor(access, whose),
      })),
    ),
    floods: await Promise.all(
      floods.map(async ({ at, userId: writer, ...card }) => ({
        ...card,
        since: at.toISOString(),
        account: accountOf(access, { writer }),
        own: await ownFor(access, { writer, reporters: [] }),
      })),
    ),
  };
}

/** A page of what waits, the longest first. `show` and `after` come from the address. */
export async function heldQueue(access: Access, { searchParams }: URL): Promise<HeldQueue> {
  const { userId, staff } = access,
    asked = searchParams.get("show"),
    after = searchParams.get("after");
  const show = asked === "pictures" || asked === "links" || asked === "posts" ? asked : "everything";
  const held = heldRows(),
    withCards = after === null;
  const { rows, more } = await held.waiting(KINDS[show], placeOf(after));
  const selves = await selvesOf(userId),
    theirs = [...new Set(rows.flatMap(({ ownerId }) => (selves.includes(ownerId) ? ownerId : [])))];
  const own = new Map(
    await Promise.all(
      theirs.map(
        async writer =>
          [
            writer,
            (await ownFor(access, { writer, reporters: [] })) ? ("other" as const) : ("alone" as const),
          ] as const,
      ),
    ),
  );
  const last = rows.at(-1);
  const hid = await sawHidden(rows.flatMap(({ kind, id }) => (kind === "link" ? [] : [{ kind, id }])));
  // Every row here still waits, so none is a picture somebody locked.
  const found = new Map(
    (await findingsOf(rows.flatMap(({ kind, aiCallId }) => (kind !== "link" && aiCallId ? aiCallId : [])))).map(
      said => [said.callId, viewOf(said)],
    ),
  );
  return {
    clips:
      withCards && (show === "everything" || show === "posts")
        ? (await heldClips()).flatMap(({ creator, id, game, name, caption, video }) =>
            selves.includes(creator) ? [] : [{ id, game, name, caption, video }],
          )
        : [],
    // Someone who may need help is there whatever is picked.
    care: withCards ? await careQueue(access) : { steps: [], cards: [], more: false },
    posts: withCards && (show === "everything" || show === "posts") ? await hiddenQueue(access) : [],
    flagged: withCards ? await flaggedQueue(access, show) : { posts: [], labels: [], floods: [], more: false },
    owner: staff.job === "owner",
    locks: mayLockPosts(access.looks),
    now: systemClock.epochMs(),
    show,
    next: more && last ? last.at.toISOString() + "_" + last.id : null,
    rows: rows.map(({ id, kind, key, state, why, aiCallId, at, ownerId, owner, link }) => {
      // One that our AI hid was up until then.
      const saw = hid.get(kind + " " + id);
      return {
        id,
        kind,
        name: owner.name,
        handle: owner.makerPage?.handle ?? null,
        since: (saw?.at ?? at).toISOString(),
        hidden: !!saw,
        picture: kind === "link" ? null : "/media/" + key,
        link: link && { title: link.title, url: link.url },
        // A row still in `checking` had no answer. With no code, no check looked, and there is nothing to say.
        said: state === "checking" ? "slow" : (SAID.get(why ?? "") ?? null),
        own: own.get(ownerId) ?? null,
        ai: saw?.ai ?? found.get(aiCallId ?? ""),
      };
    }),
  };
}

/** `gone` is no longer what they saw, and `own` reads as a missing address does (staff spec, section 2.4). */
const STATUS = { done: 204, gone: 409, own: 404, no_file: 422 } as const;

/**
 * One decision on a post or a private message the AI hid, on a name, a line or a link, up or hidden, or on a picture that is up. The id says
 * which: each has a row of its own.
 */
async function decidePost(access: Access, id: string, call: LabelCall, files: FileStore) {
  const limit = await heldRows().limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  const by = pressOf(access),
    now = new Date(systemClock.epochMs()),
    onHidden = call.do === "keep-hidden" || call.do === "put-back";
  const result =
    (await decideLabel(id, by, call, now)) ??
    (await decidePicture(id, by, call, files, now)) ??
    (await decideMessage(id, by, call, now)) ??
    (onHidden ? await decideHidden(id, by, call.do === "keep-hidden", now) : "gone");
  return empty(typeof result === "string" ? STATUS[result] : STATUS.done);
}

/** One decision on one thing, or its lock. The owning feature commits the change, its record and its notice together. */
export const decideHeld: PressRun = async (
  access,
  { do: action, reason: said, state, ...extra },
  { params, locals },
) => {
  const { userId } = access,
    id = params.id ?? "",
    { files } = locals.root;
  if (action === "show-clip" || action === "send-back") {
    if (Object.keys(extra).length || (action === "show-clip" && said !== undefined && said !== "")) return empty(400);
    const why = action === "send-back" ? PERSON_WHY.find(one => one === said) : null;
    if (state !== "waiting" || why === undefined) return empty(400);
    const limit = await heldRows().limit(userId);
    if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
    return empty(STATUS[await answerHeldClip(id, { by: pressOf(access), why }, new Date(systemClock.epochMs()))]);
  }
  if (action === "care-write" || action === "care-leave" || action === "care-details")
    return decideCare(access, id, action);
  if (action === "keep-hidden" || action === "put-back" || action === "leave-up")
    return decidePost(access, id, { do: action }, files);
  if (action === "take-down") {
    const why = DOWN_REASONS.find(known => known === said);
    return why ? decidePost(access, id, { do: action, reason: why }, files) : empty(400);
  }
  const reason = action === "keep-out" ? REFUSAL_REASONS.find(known => known === said) : null;
  if (reason === undefined || (action !== "show" && action !== "keep-out" && action !== "lock" && action !== "seen"))
    return empty(400);
  const limit = await heldRows().limit(userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  const press = pressOf(access);
  if (action === "seen") return empty(STATUS[await keepSeen(id, press, new Date(systemClock.epochMs()))]);
  return empty(
    STATUS[
      await (action === "lock"
        ? lockHeld(id, press, files)
        : reason
          ? refuseHeld(id, reason, press, files)
          : showHeld(id, press, files))
    ],
  );
};
