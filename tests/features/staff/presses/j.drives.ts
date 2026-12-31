import { expect } from "bun:test";
import { chicagoDayOf } from "../../../../src/lib/clock.ts";
import type { Drive } from "./drive.ts";

const switches = { press: "PUT /api/staff/switches/[name]", room: "set_up" } as const;
/** One switch as it is before the press, with nobody asking about it. */
const switched = async (db: Parameters<Drive["make"]>[0], name: string, off: boolean) => {
  const row = { off, why: "", byId: "jobowner", at: new Date() };
  await db.staffAsk.deleteMany({ where: { subjectKind: "switch" } });
  await db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
  return { params: { name }, subject: { kind: "switch", id: name } };
};

/** The checks of new posts, on or off, with the two switches that need them off. */
const looks = { press: "PUT /api/staff/ai/switches/[name]", room: "set_up" } as const;
const looked = async (db: Parameters<Drive["make"]>[0], off: boolean) => {
  await db.staffSwitch.deleteMany({ where: { name: { in: ["ai_look_messages", "ai_look_hide"] } } });
  return switched(db, "ai_looks", off);
};

/** Unit J's presses. A question is a new one each time, and with no service it is kept all the same. */
export const drives: Drive[] = [
  {
    press: "POST /api/staff/ai/ask",
    action: "ai.ask",
    room: "desk",
    limit: "api:staff:ask:",
    again: true,
    make: async () => ({
      params: {},
      body: { question: "How many reports are open?" },
      aiCallId: expect.any(String) as string,
    }),
  },
  {
    press: "PUT /api/staff/owner/away",
    action: "owner.away",
    room: "owner",
    same: true,
    make: async db => {
      await db.staffAway.deleteMany();
      const day = (ahead: number) => chicagoDayOf(Date.now() + ahead * 86_400_000),
        body = { do: "away", from: day(0), until: day(7), cover: "joblead" };
      return { params: {}, body, stale: { ...body, cover: "jobchecker" }, detail: { on: true } };
    },
  },
  {
    press: "PUT /api/staff/owner/invites",
    action: "owner.invite",
    room: "owner",
    again: true,
    make: async () => ({ params: {}, body: { do: "make", places: 5 }, detail: { on: true, places: 5 } }),
  },
  {
    press: "PUT /api/staff/owner/invites",
    action: "owner.invite",
    room: "owner",
    make: async db => {
      const token = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");
      await db.invite.create({ data: { token, places: 1, madeAt: new Date() } });
      return { params: {}, body: { do: "end", token }, detail: { on: false, places: 1 } };
    },
  },
  {
    press: "PUT /api/staff/owner/invites",
    action: "owner.let_in",
    room: "owner",
    make: async db => {
      const id = "waits-" + crypto.randomUUID().slice(0, 8);
      await db.user.create({ data: { id, name: "Fern", email: id + "@example.test", waitingSince: new Date() } });
      return { params: {}, body: { do: "let_in", id }, subject: { kind: "account", id } };
    },
  },
  {
    press: "PUT /api/staff/letters/[id=id]",
    action: "letter.answer",
    room: "letters",
    make: async db => {
      const id = "letter" + crypto.randomUUID().replaceAll("-", "").slice(0, 18);
      const row = { sentAs: crypto.randomUUID(), kind: "privacy", email: "sam@example.test", language: "en" };
      await db.letter.create({ data: { id, ...row, words: "What do you keep?", details: {}, at: new Date() } });
      return {
        params: { id },
        body: { outcome: "answered", words: "Here it is." },
        subject: { kind: "letter", id },
        detail: { about: "privacy", outcome: "answered" },
      };
    },
  },
  {
    ...switches,
    action: "switch.off",
    make: async db => ({
      ...(await switched(db, "new_games", false)),
      body: { off: true, reason: "flood" },
      why: "Too much at once",
    }),
  },
  {
    ...switches,
    action: "switch.on",
    make: async db => ({ ...(await switched(db, "ai_auto_hide", true)), body: { off: false } }),
  },
  { ...looks, action: "switch.on", make: async db => ({ ...(await looked(db, true)), body: { off: false } }) },
  {
    ...looks,
    action: "switch.off",
    make: async db => ({ ...(await looked(db, false)), body: { off: true, reason: "flood" }, why: "Too much at once" }),
  },
  {
    ...switches,
    action: "ask.make",
    make: async db => ({
      ...(await switched(db, "sign_ups", true)),
      body: { off: false, why: "It is quiet again." },
      why: "It is quiet again.",
    }),
  },
];
