import { GAMES } from "../../../../scripts/seed-preview.ts";
import { rolesOf, type StaffJob, type Tick } from "../../../../src/features/staff/jobs.ts";
import { teamMember } from "../../../../src/features/staff/repository.ts";
import { databasePerRequest } from "../../../../src/lib/server/db.ts";
import { codeApps, numbersNow } from "../../../support/code-app.ts";
import type { Drive, Made } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
const at = () => new Date(),
  id = () => "k" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);

export async function versionOf(db: Db, userId: string) {
  let version = "";
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      version = (await teamMember(userId))!.version;
      return new Response();
    },
  });
  return version;
}
async function member(db: Db) {
  return (await db.user.create({ data: { id: id(), name: "Kai", email: crypto.randomUUID() + "@example.test" } })).id;
}
/** Someone on staff with a code app, and a sign-in in the staff pages. */
export async function onStaff(
  db: Db,
  job: StaffJob,
  { ticks = [], ...more }: { ticks?: Tick[]; pausedAt?: Date; endedAt?: Date; endedWhy?: string } = {},
) {
  const userId = await member(db),
    soon = new Date(Date.now() + 3600_000);
  await db.staffMember.create({ data: { userId, job, addedAt: at(), addedById: "jobowner", ...more } });
  await db.staffTick.createMany({ data: ticks.map(room => ({ userId, room, givenById: "jobowner", givenAt: at() })) });
  if (more.endedAt) return userId;
  await db.staffAssignment.createMany({ data: rolesOf(job, ticks).map(role => ({ userId, role })) });
  const bytes = new Uint8Array(12);
  await db.staffCodeApp.create({ data: { userId, sealed: bytes, iv: bytes, confirmedAt: at(), madeAt: at() } });
  const { id: memberSessionId } = await db.session.create({
    data: { userId, token: crypto.randomUUID(), expiresAt: soon },
  });
  await db.staffSession.create({
    data: { userId, memberSessionId, tokenHash: crypto.randomUUID(), madeAt: at(), seenAt: at(), expiresAt: soon },
  });
  return userId;
}

/** One call in the record, a page left up unless it says otherwise. */
export async function callBy(
  db: Db,
  actorId: string,
  line: { action?: string; subjectKind?: string; subjectId?: string; at?: Date; detail?: object } = {},
) {
  const call = {
    actor: "person",
    job: "checker",
    room: "reports",
    at: at(),
    action: "report.page.leave_up",
    subjectKind: "page",
    subjectId: "seed-mod-maker",
  } as const;
  return (await db.staffRecord.create({ data: { ...call, ...line, id: id(), actorId } })).id;
}

/** Whoever the presses are made by, each with a code app. */
const pressers = ["jobowner", "joblead", "jobread_only"];
const change = (
  action: string,
  order: object,
  says: Pick<Made, "why" | "detail"> = {},
  who: Parameters<typeof onStaff>[2] = {},
  numbers = true,
): Drive => ({
  press: "PUT /api/staff/people/[id=id]",
  action,
  room: "people",
  make: async db => {
    const userId = await onStaff(db, "help", who);
    if (numbers) await codeApps(db, ...pressers);
    const code = numbers ? await numbersNow() : undefined;
    return {
      params: { id: userId },
      body: { ...order, code, version: await versionOf(db, userId) },
      stale: { ...order, code, version: "old" },
      subject: { kind: "account", id: userId },
      ...says,
    };
  },
});

/** A press on a page of How we do it. `make` gives what it says beside when the page was last changed. */
const how = (action: string, since: boolean, make: (db: Db) => Promise<object>): Drive => ({
  press: "PUT /api/staff/how/[page]",
  action,
  room: "how",
  make: async db => {
    const { changedAt } = await db.staffHowTo.findUniqueOrThrow({ where: { slug: "safety" } }),
      body = await make(db);
    return {
      params: { page: "safety" },
      body: { ...body, ...(since && { since: changedAt }) },
      stale: { ...body, ...(since ? { since: at() } : { suggestion: "gone" }) },
      subject: { kind: "how", id: "safety" },
    };
  },
});
const suggested = async (db: Db) => {
  const { id: pageId } = await db.staffHowTo.findUniqueOrThrow({ where: { slug: "safety" } });
  return (
    await db.staffHowToSuggestion.create({
      data: { pageId, body: "Ask a Lead first.", aiCallId: "call", state: "open", at: at() },
    })
  ).id;
};

export const drives: Drive[] = [
  {
    press: "POST /api/staff/people",
    action: "staff.add",
    room: "people",
    make: async db => {
      const account = await member(db);
      await codeApps(db, ...pressers);
      const code = await numbersNow();
      return {
        params: {},
        body: { account, job: "help", code },
        stale: { account: await onStaff(db, "help"), job: "help", code },
        subject: { kind: "account", id: account },
        detail: { job: "help" },
      };
    },
  },
  change("staff.job", { do: "job", job: "checker" }, { detail: { job: "checker", was: "help" } }, { ticks: ["money"] }),
  change("staff.tick", { do: "tick", tick: "money", on: true }, { detail: { tick: "money" } }),
  change(
    "staff.untick",
    { do: "tick", tick: "money", on: false },
    { detail: { tick: "money" } },
    { ticks: ["money"] },
    false,
  ),
  change("staff.reset", { do: "reset" }),
  change("staff.pause", { do: "pause", why: "Away until May" }, { why: "Away until May" }, {}, false),
  change("staff.let_back", { do: "let-back" }, {}, { pausedAt: new Date() }),
  change("staff.alone", { do: "alone" }),
  change("staff.end", { do: "end", reason: "left" }, { why: "Left", detail: { why: "left" } }, {}, false),
  change(
    "staff.end",
    { do: "end", reason: "other", why: "Found a new job" },
    { why: "Found a new job", detail: { why: "other" } },
    {},
    false,
  ),
  change("staff.put_back", { do: "put-back" }, {}, { endedAt: new Date(), endedWhy: "Left" }),
  {
    press: "PUT /api/staff/look-over/[id=id]",
    action: "staff.look_over",
    room: "people",
    make: async db => {
      const userId = await onStaff(db, "checker"),
        call = await callBy(db, userId);
      return {
        params: { id: call },
        body: { agreed: false, why: "It copies a page." },
        subject: { kind: "account", id: userId },
        why: "It copies a page.",
        detail: { agreed: false, call },
      };
    },
  },
  // Someone who reads the record only has no case to practise on.
  {
    press: "POST /api/staff/practice",
    action: "practice.call",
    room: "practice",
    by: "checker",
    make: async db => {
      const userId = await member(db),
        { id: talk } = await db.talk.create({
          data: {
            id: id(),
            gameId: GAMES[0].id,
            userId,
            title: "Tips?",
            body: "How do I jump?",
            madeAt: at(),
            changedAt: at(),
          },
        });
      // Nobody practises on the calls of someone who is still learning.
      await db.staffMember.update({ where: { userId: "joblead" }, data: { aloneAt: at() } });
      const past = await callBy(db, "joblead", {
        action: "report.post.leave_up",
        subjectKind: "talk",
        subjectId: talk,
      });
      return {
        params: {},
        body: { case: past, call: "take_down" },
        stale: { case: "gone", call: "leave" },
        detail: { same: false },
      };
    },
  },
  how("how.edit", true, async () => ({ do: "edit", body: "Ask the owner first." })),
  how("how.take", true, async db => ({ do: "take", suggestion: await suggested(db) })),
  how("how.leave", false, async db => ({ do: "leave", suggestion: await suggested(db) })),
];
