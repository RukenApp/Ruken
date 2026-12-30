import type { AppRoot } from "../../../lib/server/root.ts";
import { validHandle } from "../../accounts/accounts.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { gate } from "../../creators/creators.ts";
import {
  closedMonths,
  creatorConflictsNow,
  creatorNow,
  creatorsIn,
  gameShares,
  isMonth,
  playerWith,
  playsBehind,
  studioAt,
  studioNow,
  typedHandle,
  type Month,
} from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { forOthers } from "../jobs.ts";
import { atWork, nameUnder, takeWhose } from "../repository.ts";
import { accountAddress, WHYS } from "./find.browser.ts";
import { lawful } from "./find.ts";
import { isId, rowKey, takesTwo } from "./holds.ts";
import {
  MORE_ACCOUNTS,
  MOST_ACCOUNTS,
  MOST_GAMES,
  type PlaysGame,
  type PlaysView,
  type Whose,
} from "./plays.browser.ts";
import { refusal } from "./record.ts";
import { only } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell, details } = pickStaffWords("en"),
  { hold } = pickMoneyDeskWords("en");

type Keys = Pick<AppRoot, "staff" | "auth">;
/** The plays behind a game's share, and before that the month, the studio and the game to pick. `asked` is what the page's address holds. Whoever shares a studio's money sees nothing of it here while somebody else can look. */
export async function playsRoom(access: Access, asked: URLSearchParams, root: Keys): Promise<PlaysView> {
  const { staff } = root;
  const months = (await closedMonths())
      .filter(({ state, statements }) => state === "final" && statements)
      .map(({ month }) => month)
      .slice(0, 12),
    wanted = asked.get("month");
  const month = months.find(one => one === wanted) ?? months[0],
    at = typedHandle(asked.get("at") ?? "").slice(0, 80),
    none = { law: lawful(access), months, at, games: [], studio: null, game: null, two: false, own: false };
  if (!month) return { ...none, month: null, missing: false };
  const one = asked.get("game") ?? "",
    [picked] = /^[\w-]{1,64}$/.test(one) ? await gameShares(month, { game: one, most: 1 }) : [];
  const studio = picked?.studio ?? (validHandle(at) ? await studioAt(at) : null);
  if (at && !studio) return { ...none, month, missing: true };
  const its = studio ? await studioNow(studio, month) : null,
    whose = studio ? [studio, ...(its?.sharers.map(({ userId }) => userId) ?? [])] : [],
    can = await atWork();
  if (forOthers(can, access.userId, whose)) return { ...none, month, missing: false, own: true };
  const ids = studio && !picked && gate(root, "pool") ? await creatorsIn(studio, month) : [];
  const creator = asked.get("creator");
  if (creator && studio && ids.includes(creator)) {
    if (forOthers(can, access.userId, await creatorConflictsNow(creator, studio, month, new Date())))
      return { ...none, month, missing: false, own: true };
    const pay = await creatorNow(creator, studio, month);
    if (!pay) return { ...none, month, missing: true };
    const name = await namesOf([creator, studio]),
      key = rowKey(staff.sealKey, month, `creator:${creator}:${studio}`);
    const players = [...Map.groupBy(pay.free, p => p.playerUserId)]
      .map(([id, rows]) => ({
        id: key(id),
        made: rows[0]!.made.toISOString(),
        came: rows.flatMap(p => (p.came ? [p.came.toISOString()] : [])).sort()[0] ?? null,
        cents: rows.reduce((sum, p) => sum + p.left, 0),
      }))
      .sort((a, b) => b.cents - a.cents);
    return {
      ...none,
      month,
      missing: false,
      two: true,
      creator: { id: creator, source: name(studio), players },
      studio: { id: studio, name: name(creator), owed: pay.owed, people: [] },
    };
  }
  // One studio's games are all there. It takes many to fill a page.
  const shares = picked
      ? [picked]
      : await gameShares(month, { studio: studio ?? undefined, most: studio ? MOST_ACCOUNTS : MOST_GAMES }),
    name = await namesOf([studio, ...ids, ...shares.map(share => share.studio)]);
  return {
    ...(ids.length && { creators: ids.map(id => ({ id, name: name(id) })) }),
    ...none,
    month,
    missing: false,
    games: shares.map(({ id, name: title, studio, cents }) => ({ id, name: title, studio: name(studio), cents })),
    studio: its && {
      id: studio!,
      name: name(studio),
      owed: its.owed,
      people: its.sharers.map(({ percent, owed }) => ({ percent, owed })),
    },
    two: takesTwo(can("money_move"), whose),
    game: picked
      ? await gameOf(picked, month, Number(asked.get("show")), rowKey(staff.sealKey, month, picked.id))
      : null,
  };
}

async function gameOf(
  { id, name, studio }: { id: string; name: string | null; studio: string },
  month: Month,
  show: number,
  keyOf: (userId: string) => string,
): Promise<PlaysGame | null> {
  const plays = await playsBehind(
    studio,
    month,
    id,
    Math.min(MOST_ACCOUNTS, Math.max(MORE_ACCOUNTS, Math.trunc(show) || 0)),
  );
  return (
    plays && {
      id,
      name,
      cents: Number(plays.cents),
      weight: String(plays.weight),
      left: Number(plays.left),
      more: plays.more,
      accounts:
        plays.accounts &&
        plays.accounts.map(({ userId, made, gone, seconds, weight, held }) => ({
          id: keyOf(userId),
          gone,
          made: made.toISOString(),
          seconds,
          weight: String(weight),
          held,
        })),
    }
  );
}

/**
 * Says whose an account behind a share is, once it is written down why: `{ studio, month, game, account, why }`, with `account` as the key of its row. It answers
 * the name and where the account opens, and nothing else about them.
 */
export const whosePlays: PressRun = async (access, fields, { locals: { root } }) => {
  const { studio, month, game, account } = fields,
    why = WHYS.find(one => one === fields.why),
    { staff, userId } = access;
  if (
    !only(fields, "studio", "month", "game", "account", "why") ||
    !why ||
    !isId(studio) ||
    !isId(game) ||
    !isId(account) ||
    typeof month !== "string" ||
    !isMonth(month)
  )
    return empty(400);
  if (why === "law" && !lawful(access)) return empty(404);
  const no = refusal(await takeWhose(userId));
  if (no) return no;
  const its = await studioNow(studio, month),
    sharers = [studio, ...(its?.sharers.map(({ userId }) => userId) ?? [])];
  if (forOthers(await atWork(), userId, sharers)) return Response.json({ says: hold.own }, { status: 409 });
  const id = its && (await playerWith(account, rowKey(root.staff.sealKey, month, game), studio, month, game));
  if (!id) return Response.json({ says: shell.fresh }, { status: 409 });
  const name = await nameUnder(id, staff, {
    why: details.why[why],
    detail: { why },
    room: "money_held",
    doneAlone: sharers.includes(userId),
  });
  return name === null ? empty(404) : Response.json({ name, href: accountAddress(id) ?? null } satisfies Whose);
};
