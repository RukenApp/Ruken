import type { Drive } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
let made = 0;
const standing = {
  press: "POST /api/staff/accounts/[id=id]/standing",
  room: "safety",
  limit: "api:staff:standing:",
} as const;
const member = async (db: Db) => {
  const id = "decidedabout" + String(++made).padStart(12, "0");
  await db.user.create({ data: { id, name: "Pebble", email: id + "@example.test" } });
  return { params: { id }, subject: { kind: "account", id } };
};
/** An ask to close a new account for good, by someone the yes and the no can come after. */
const answering = { press: "PUT /api/staff/asks/[id=id]", room: "safety", limit: "api:staff:standing:" } as const;
const asked = async (db: Db) => {
  const { subject } = await member(db);
  const { id } = await db.staffAsk.create({
    data: {
      kind: "ban",
      subjectKind: "account",
      subjectId: subject.id,
      why: "They keep doing it.",
      payload: { reason: "threats", first: null },
      askedById: "jobchecker",
      askedAt: new Date(),
    },
  });
  return { params: { id }, subject };
};

/** An ask to look again at a page the owner took down, which anyone else in Reports can answer. */
const looking = { press: "PUT /api/staff/appeals/[id=id]", room: "reports", limit: "api:staff:appeal:" } as const;
const lookAgain = async (db: Db) => {
  const { params } = await member(db),
    at = new Date(),
    userId = params.id;
  await db.makerPage.create({ data: { userId, name: "Pebble", handle: "pebble-" + made, listed: false } });
  const { id: subjectId } = await db.pageTakedown.create({
    data: { pageUserId: userId, reason: "copied", byId: "jobowner", at },
  });
  const { id } = await db.appeal.create({
    data: { userId, subjectKind: "page", subjectId, words: "I drew it.", askedAt: at, firstCallById: "jobowner" },
  });
  return { params: { id }, subject: { kind: "page", id: userId } };
};

/** Someone who asks about their suspension for harming a child. */
const aboutHarm = async (db: Db) => {
  const { params, subject } = await member(db),
    at = new Date(),
    userId = params.id;
  const { id: subjectId } = await db.accountHold.create({
    data: {
      userId,
      kind: "days",
      reason: "child_safety",
      fromAt: at,
      until: new Date(at.getTime() + 864e5),
      madeById: "joblead",
    },
  });
  const { id } = await db.appeal.create({
    data: { userId, subjectKind: "hold", subjectId, words: "It wasn't me.", askedAt: at, firstCallById: "joblead" },
  });
  return { params: { id }, subject };
};

/** Unit F's presses. */
export const drives: Drive[] = [
  {
    ...standing,
    action: "account.strike",
    make: async db => {
      const body = { do: "strike", reason: "scam", note: "Asked for a password.", step: "warning" };
      return {
        ...(await member(db)),
        body,
        stale: { ...body, step: "seven" },
        why: body.note,
        detail: { reason: "scam", step: "warning", days: 0 },
      };
    },
  },
  {
    ...standing,
    action: "account.hold",
    make: async db => ({
      ...(await member(db)),
      body: { do: "hold", reason: "fraud", note: "", days: 7 },
      detail: { reason: "fraud", days: 7 },
    }),
  },
  {
    ...standing,
    same: true,
    action: "account.lift",
    make: async db => {
      const about = await member(db),
        fromAt = new Date(),
        until = new Date(fromAt.getTime() + 864e5);
      const { id } = await db.accountHold.create({
        data: { userId: about.params.id, kind: "days", reason: "other", fromAt, until, madeById: "jobowner" },
      });
      const body = { do: "lift", holds: [id], why: "It was a mix-up." };
      return { ...about, body, stale: { ...body, holds: ["another"] }, why: body.why };
    },
  },
  {
    press: "POST /api/staff/asks",
    room: "safety",
    limit: "api:staff:standing:",
    action: "ask.make",
    make: async db => {
      const { subject } = await member(db),
        body = { kind: "ban", account: subject.id, reason: "threats", why: "Said where someone lives." };
      return { params: {}, subject, body, why: body.why, detail: { reason: "threats" } };
    },
  },
  {
    ...answering,
    action: "account.ban",
    make: async db => ({ ...(await asked(db)), body: { do: "yes" }, detail: { reason: "threats" } }),
  },
  {
    press: answering.press,
    limit: answering.limit,
    room: "ai",
    action: "ai.limit",
    make: async db => {
      const { limitMicros } = await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } }),
        was = Number(limitMicros) / 10_000,
        payload = { cents: was + 100, was };
      const { id } = await db.staffAsk.create({
        data: { kind: "ai_limit", why: "It ran out.", payload, askedById: "joblead", askedAt: new Date() },
      });
      return { params: { id }, body: { do: "yes" }, detail: payload };
    },
  },
  {
    ...answering,
    room: "set_up",
    action: "switch.on",
    make: async db => {
      const off = { off: true, why: "Too much at once", byId: "jobowner", at: new Date() },
        name = "sign_ups",
        subject = { kind: "switch", id: name };
      await db.staffAsk.deleteMany({ where: { kind: name } });
      await db.staffSwitch.upsert({ where: { name }, create: { name, ...off }, update: off });
      const { id } = await db.staffAsk.create({
        data: {
          kind: name,
          subjectKind: "switch",
          subjectId: name,
          why: "It is quiet again.",
          payload: {},
          askedById: "jobowner",
          askedAt: new Date(),
        },
      });
      return { params: { id }, subject, body: { do: "yes" } };
    },
  },
  {
    ...answering,
    action: "ask.refuse",
    make: async db => ({
      ...(await asked(db)),
      body: { do: "no", why: "A strike is enough." },
      why: "A strike is enough.",
    }),
  },
  { ...answering, action: "ask.take_back", make: async db => ({ ...(await asked(db)), body: { do: "take-back" } }) },
  {
    ...looking,
    action: "appeal.change",
    make: async db => ({
      ...(await lookAgain(db)),
      body: { do: "change", why: "It is their own." },
      why: "It is their own.",
    }),
  },
  {
    ...looking,
    action: "appeal.keep",
    make: async db => ({ ...(await lookAgain(db)), body: { do: "keep", why: "Same logo." }, why: "Same logo." }),
  },
  ...(["change", "keep"] as const).map((act): Drive => ({
    ...looking,
    room: "safety",
    action: "child_safety.look_" + act,
    make: async db => ({ ...(await aboutHarm(db)), body: { do: act, why: "I looked again." }, why: "I looked again." }),
  })),
];
