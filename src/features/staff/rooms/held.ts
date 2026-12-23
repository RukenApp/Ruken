import { systemClock } from "../../../lib/clock.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { empty, respond } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { REFUSAL_REASONS, refuseHeld, showHeld } from "../../profiles/profiles.ts";
import { heldRows, type HeldKind } from "../repository.ts";
import type { HeldQueue, HeldSaid, HeldShow } from "./held.browser.ts";
import type { Access, PressRun } from "./shell.ts";

const KINDS: Record<HeldShow, readonly HeldKind[]> = {
  everything: ["photo", "banner", "link"], pictures: ["photo", "banner"], links: ["link"],
};
/** The codes the checks answer with. One that isn't here says nothing on the card. */
const SAID = new Map<string, HeldSaid>([
  ["slow", "slow"], ["short_link", "short"], ["punycode", "letters"], ["looks_like_ruken", "looksLikeUs"], ["unsafe_site", "unsafe"],
  ...["not_an_address", "not_https", "login", "ip_address", "port"].map(code => [code, "address"] as const),
]);

function placeOf(cursor: string | null) {
  if (cursor === null) return null;
  const [, date = "", id = ""] = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)_([a-z0-9]{1,64})$/.exec(cursor) ?? [];
  const at = new Date(date);
  if (Number.isNaN(at.getTime())) throw new GameError(pickMakerWords("en").checks.action);
  return { at, id };
}

/** A page of what waits, the longest first. `show` and `after` come from the address. */
export async function heldQueue({ userId, staff }: Access, { searchParams }: URL): Promise<HeldQueue> {
  const asked = searchParams.get("show"), show = asked === "pictures" || asked === "links" ? asked : "everything";
  const held = heldRows();
  const { rows, more } = await held.waiting(KINDS[show], placeOf(searchParams.get("after")));
  const own = rows.some(({ ownerId }) => ownerId === userId) && (await held.othersDecide(userId) ? "other" : "alone");
  const last = rows.at(-1);
  return {
    owner: staff.job === "owner", now: systemClock.epochMs(), show, next: more && last ? last.at.toISOString() + "_" + last.id : null,
    // An account can be deleted for good after its row is read and before its name is. Then the row has no owner, and is gone too.
    rows: rows.filter(({ owner }) => Boolean(owner)).map(({ id, kind, key, state, why, at, ownerId, owner, link }) => ({
      id, kind, name: owner.name, handle: owner.makerPage?.handle ?? null, since: at.toISOString(),
      picture: kind === "link" ? null : "/media/" + key, link: link && { title: link.title, url: link.url },
      // A row still in `checking` had no answer. With no code, no check looked, and there is nothing to say.
      said: state === "checking" ? "slow" : SAID.get(why ?? "") ?? null,
      own: ownerId === userId && own ? own : null,
    })),
  };
}

/** `gone` is no longer what they saw, and `own` reads as a missing address does (staff spec, section 2.4). */
const STATUS = { done: 204, gone: 409, own: 404, no_file: 422 } as const;

/** One decision on one thing. The change, its line and its notice are one transaction, in `profiles`. */
export const decideHeld: PressRun = async ({ staff, userId }, { do: action, reason: said }, { params, locals }) => {
  const id = params.id ?? "", { files } = locals.root;
  const reason = action === "keep-out" ? REFUSAL_REASONS.find(known => known === said) : null;
  if (reason === undefined || action !== "show" && action !== "keep-out") return empty(400);
  const held = heldRows();
  const limit = await held.limit(userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  const doneAlone = await held.isOwn(id, userId) && !await held.othersDecide(userId);
  const press = { actorId: userId, job: staff.job, doneAlone };
  return empty(STATUS[await (reason ? refuseHeld(id, reason, press, files) : showHeld(id, press, files))]);
};
