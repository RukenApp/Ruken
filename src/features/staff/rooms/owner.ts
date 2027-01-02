import { chicagoStartOf } from "../../../lib/chicago-day.ts";
import { chicagoDayOf, systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { aiBudget } from "../../record/record.ts";
import { keepAway, linesSince, MICROS_IN_A_CENT, ownerAway, team, type Standing } from "../repository.ts";
import { asksOnlyFor } from "./asks.ts";
import { invitesNow } from "./invites.ts";
import type { Looks, OwnerView, ServiceUse } from "./owner.browser.ts";
import { tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

type Root = Pick<
  AppRoot,
  "uses" | "ai" | "pictures" | "links" | "looker" | "translator" | "auth" | "inviteOnly" | "adultsOnly"
>;
const HOUR = 3_600_000;

/** Who lost their phone and has only the Owner to reset their code app: a Lead, and everyone while no Lead is at work. */
export function lostToOwner(people: Standing[]): Standing[] {
  const leads = people.some(({ job, endedAt, pausedAt }) => job === "lead" && !endedAt && !pausedAt);
  return people.filter(({ asked, job, endedAt }) => asked && !endedAt && job !== "owner" && (job === "lead" || !leads));
}

/** Who looked at personal details in the last hour, the most looks first. */
export async function looksLately(now: Date): Promise<Looks[]> {
  const people = new Map<string, Looks>();
  for (const { actorId, actorName } of await linesSince(["account.details"], new Date(now.getTime() - HOUR))) {
    const id = actorId ?? "",
      { n } = people.get(id) ?? { n: 0 };
    people.set(id, { id, name: actorName, n: n + 1 });
  }
  return [...people.values()].sort((a, b) => b.n - a.n);
}

/** Every outside service, and whether it is set up. The free ones are on plans the owner picked. No vendor is asked what it costs. */
function servicesOf({ uses, ai, pictures, links, looker, translator }: Root): OwnerView["services"] {
  const outside = ({ name }: { name: string }) => !["off", "fake", "local"].includes(name);
  const own = (used: boolean): ServiceUse => (used ? "own" : "notUsed"),
    free = (used: boolean): ServiceUse => (used ? "free" : "notUsed");
  return Object.entries({
    cloudflare: "own",
    neon: "own",
    twilio: own(uses.twilio),
    resend: own(uses.resend),
    github: free(uses.github),
    sentry: free(uses.sentry),
    posthog: free(uses.posthog),
    didit: free(uses.didit),
    coinflow: own(uses.coinflow),
    decisions: own(outside(ai.decisions)),
    writer: own(outside(ai.writer)),
    openai: own(outside(looker)),
    anthropic: outside(translator) ? "counted" : "notUsed",
    pictures: own(outside(pictures)),
    links: own(outside(links)),
    domain: "own",
  } satisfies Record<OwnerView["services"][number]["name"], ServiceUse>).map(
    ([name, use]) => ({ name, use }) as OwnerView["services"][number],
  );
}

export async function ownerRoom(access: Access, root: Root): Promise<OwnerView> {
  const now = new Date(systemClock.epochMs()),
    people = await team(),
    away = await ownerAway(now),
    { limitMicros, spentMicros } = await aiBudget(now);
  return {
    now: now.getTime(),
    today: chicagoDayOf(now.getTime()),
    asks: await asksOnlyFor(access),
    lost: lostToOwner(people).map(({ id, name }) => ({ id, name })),
    people: people
      .filter(({ job, endedAt, pausedAt }) => job !== "owner" && !endedAt && !pausedAt)
      .map(({ id, name, job, ticks, version }) => ({ id, name, job, ticks, version })),
    looks: await looksLately(now),
    ai: { spent: Math.round(spentMicros / MICROS_IN_A_CENT), limit: Math.floor(limitMicros / MICROS_IN_A_CENT) },
    away: away && { from: away.from.toISOString(), until: away.until.toISOString(), cover: away.cover },
    services: servicesOf(root),
    invites: await invitesNow(root),
  };
}

/** Says when the Owner is away and which Lead covers, or that they are back. They are back at the start of the day `until`. */
export const setAway: PressRun = async (access, { do: act, from, until, cover, ...rest }) => {
  const fromAt = typeof from === "string" ? chicagoStartOf(from) : null,
    back = typeof until === "string" ? chicagoStartOf(until) : null;
  if (Object.keys(rest).length) return empty(400);
  if (
    act === "back"
      ? [from, until, cover].some(one => one !== undefined)
      : act !== "away" ||
        !fromAt ||
        !back ||
        back <= fromAt ||
        back.getTime() <= systemClock.epochMs() ||
        typeof cover !== "string" ||
        !/^[\w-]{1,64}$/.test(cover)
  )
    return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const no = await keepAway(
    access.staff,
    act === "back" ? null : { fromAt: fromAt!, until: back!, coverId: cover as string },
  );
  if (no === "cover") throw new GameError(pickStaffWords("en").owner.away.notLead, 409);
  return no ? empty(404) : Response.json({ on: act === "away" && fromAt!.getTime() <= systemClock.epochMs() });
};
