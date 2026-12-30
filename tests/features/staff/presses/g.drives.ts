import type { Drive } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
let made = 0;
/** A member with a phone number of their own. */
const member = (db: Db) => {
  const id = "looked-up-" + ++made,
    phoneNumber = "+1312555" + String(1000 + made);
  return db.user.create({
    data: { id, name: "Pebble", email: id + "@example.test", phoneNumber },
    select: { id: true, phoneNumber: true },
  });
};
const find = { press: "POST /api/staff/find", room: "find", limit: "api:staff:look-up:", again: true } as const;
const detail = { by: "phone" };

export const drives: Drive[] = [
  {
    ...find,
    alone: true,
    action: "account.open",
    make: async db => {
      const { id, phoneNumber } = await member(db);
      return { params: {}, body: { q: phoneNumber }, subject: { kind: "account", id }, detail };
    },
  },
  {
    ...find,
    alone: true,
    action: "account.miss",
    make: async () => ({ params: {}, body: { q: "+1 312 555 0999" }, detail }),
  },
  {
    ...find,
    press: "POST /api/staff/accounts/[id=id]/details",
    limit: "api:staff:details:",
    alone: true,
    action: "account.details",
    make: async db => {
      const { id } = await member(db);
      return {
        params: { id },
        body: { why: "help" },
        subject: { kind: "account", id },
        why: "A help chat",
        detail: { why: "help" },
      };
    },
  },
  {
    ...find,
    press: "POST /api/staff/notes",
    action: "account.note",
    make: async db => {
      const { id } = await member(db);
      return { params: {}, body: { account: id, words: "Asked about a refund." }, subject: { kind: "account", id } };
    },
  },
];
