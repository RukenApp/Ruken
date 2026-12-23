import type { Drive } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
let made = 0;
const standing = { press: "POST /api/staff/accounts/[id=id]/standing", room: "safety", limit: "api:staff:standing:" } as const;
const member = async (db: Db) => {
  const id = "decidedabout" + String(++made).padStart(12, "0");
  await db.user.create({ data: { id, name: "Pebble", email: id + "@example.test" } });
  return { params: { id }, subject: { kind: "account", id } };
};
/** An ask to close a new account for good, by someone the yes and the no can come after. */
const answering = { press: "PUT /api/staff/asks/[id=id]", room: "safety", limit: "api:staff:standing:" } as const;
const asked = async (db: Db) => {
  const { subject } = await member(db);
  const { id } = await db.staffAsk.create({ data: { kind: "ban", subjectKind: "account", subjectId: subject.id, why: "They keep doing it.",
    payload: { reason: "threats", first: null }, askedById: "job-checker", askedAt: new Date() } });
  return { params: { id }, subject };
};

/** Unit F's presses. */
export const drives: Drive[] = [
  { ...standing, action: "account.strike", make: async db => {
    const body = { do: "strike", reason: "scam", note: "Asked for a password.", step: "warning" };
    return { ...await member(db), body, stale: { ...body, step: "seven" }, why: body.note, detail: { reason: "scam", step: "warning", days: 0 } };
  } },
  { ...standing, action: "account.hold", make: async db =>
    ({ ...await member(db), body: { do: "hold", reason: "fraud", note: "", days: 7 }, detail: { reason: "fraud", days: 7 } }) },
  { ...standing, same: true, action: "account.lift", make: async db => {
    const about = await member(db), fromAt = new Date(), until = new Date(fromAt.getTime() + 864e5);
    const { id } = await db.accountHold.create({ data: { userId: about.params.id, kind: "days", reason: "other", fromAt, until, madeById: "job-owner" } });
    const body = { do: "lift", holds: [id], why: "It was a mix-up." };
    return { ...about, body, stale: { ...body, holds: ["another"] }, why: body.why };
  } },
  { press: "POST /api/staff/asks", room: "safety", limit: "api:staff:standing:", action: "ask.make", make: async db => {
    const { subject } = await member(db), body = { kind: "ban", account: subject.id, reason: "threats", why: "Said where someone lives." };
    return { params: {}, subject, body, why: body.why, detail: { reason: "threats" } };
  } },
  { ...answering, action: "account.ban", make: async db => ({ ...await asked(db), body: { do: "yes" }, detail: { reason: "threats" } }) },
  { ...answering, action: "ask.refuse", make: async db => ({ ...await asked(db), body: { do: "no", why: "A strike is enough." }, why: "A strike is enough." }) },
  { ...answering, action: "ask.take_back", make: async db => ({ ...await asked(db), body: { do: "take-back" } }) },
];
