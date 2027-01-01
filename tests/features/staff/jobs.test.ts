import { expect, it } from "bun:test";
import {
  inJob,
  may,
  POWERS,
  roomAddress,
  rolesOf,
  ROOMS,
  roomsOf,
  type Power,
  type Room,
  type Subject,
  type Tick,
} from "../../../src/features/staff/jobs.ts";
import { roomAt } from "../../../src/features/staff/room-at.ts";
import { pickStaffWords } from "../../../src/lib/words/staff/index.ts";

const jobs = ["owner", "lead", "checker", "help", "money", "read_only"] as const;
type Job = (typeof jobs)[number];

/** The table of the staff spec, section 2.4, in its order: Owner, Lead, Checker, Help, Money, Read only. */
const TABLE: Record<Power, string> = {
  every_job: "yes yes yes yes yes yes",
  look_up: "yes yes yes yes yes no",
  to_check: "yes yes yes no no no",
  reports: "yes yes yes no no no",
  lift: "yes yes no no no no",
  ban_ask: "yes yes yes no no no",
  ban_yes: "yes yes no no no no",
  // What people write from /contact is a legal notice, or someone's details.
  letters: "yes yes no no no no",
  chats: "yes yes no yes yes no",
  refund: "yes yes no yes yes no",
  // Section 8: a bigger or second refund needs a Money person.
  refund_yes: "yes yes no no yes no",
  // The maker money spec, section 8.4: a Checker holds money and sees none of the rest.
  money_see: "yes yes no no yes yes",
  money_hold: "yes yes yes no yes no",
  money_move: "yes yes no no yes no",
  record_all: "yes yes no no no yes",
  set_up: "yes yes no no no no",
  spot_checks: "yes yes yes no no no",
  staff_room: "yes yes no no no no",
  // Section 7.8: a handbook page is the Owner's and a Lead's to change.
  handbook: "yes yes no no no no",
  owner: "yes no no no no no",
};
const powers = Object.keys(TABLE) as Power[];

it("has a row for every power", () => expect(Object.keys(POWERS).sort()).toEqual(powers.toSorted()));

it.each(powers.flatMap(power => TABLE[power].split(" ").map((want, at) => [power, jobs[at]!, want] as const)))(
  "%s for %s: %s",
  (power, job, want) => expect(may(job, [], power)).toBe(want === "yes"),
);

it.each([
  ["to_check", ["to_check"]],
  ["safety", ["reports", "look_up"]],
  ["help", ["look_up", "refund", "chats"]],
  ["money", ["refund_yes", "money_see", "money_move"]],
  ["record", ["record_all"]],
  ["set_up", ["set_up"]],
] as [Tick, Power[]][])("the %s tick adds its own powers and nothing else", (tick, added) => {
  for (const job of jobs)
    for (const power of powers)
      expect(may(job, [tick], power), job + " " + power).toBe(may(job, [], power) || added.includes(power));
});

it("lets whoever opens Held open an account too, so a card there with none to open is about one that is gone", () => {
  for (const job of jobs)
    for (const ticks of [[], ["to_check"], ["safety"], ["help"], ["money"], ["record"], ["set_up"]] as Tick[][])
      if (may(job, ticks, ROOMS.held)) expect(may(job, ticks, "look_up"), job + " " + ticks.join()).toBe(true);
});

it("a job has a tick already when it has everything the tick adds", () => {
  const ticks: Tick[] = ["to_check", "safety", "help", "money", "record", "set_up"],
    has = (job: Job) => ticks.filter(tick => inJob(job, tick));
  expect(jobs.map(has)).toEqual([ticks, ticks, ["to_check", "safety"], ["help"], ["help", "money"], ["record"]]);
});

it("no tick opens the Owner room or the Staff room", () => {
  const all: Tick[] = ["to_check", "safety", "help", "money", "record", "set_up"];
  for (const job of jobs)
    for (const power of ["owner", "staff_room"] as const)
      expect(may(job, all, power), job + " " + power).toBe(may(job, [], power));
});

it("lets nobody press anything on their own account, the Owner included", () => {
  const own = (job: Job): Subject => ({ own: true, job });
  for (const job of jobs)
    for (const power of powers) {
      const looking = ["every_job", "look_up", "record_all"].includes(power);
      expect(may(job, [], power, own(job)), job + " " + power).toBe(looking && may(job, [], power));
    }
});

it("keeps the Owner from everyone, and Leads for the Owner alone", () => {
  const on = (job: Job | null): Subject => ({ own: false, job });
  for (const job of [null, ...jobs]) {
    expect(may("owner", [], "staff_room", on(job)), "owner on " + job).toBe(job !== "owner");
    expect(may("lead", [], "staff_room", on(job)), "lead on " + job).toBe(job !== "owner" && job !== "lead");
    for (const other of ["checker", "help", "money", "read_only"] as const)
      expect(may(other, [], "staff_room", on(job))).toBe(false);
  }
  // Only the Staff room asks what job the other person has.
  expect(may("checker", [], "look_up", on("owner"))).toBe(true);
});

it("answers no to a job the database has and this code does not", () => {
  for (const power of powers) expect(may("intern" as never, [], power)).toBe(false);
});

it("does not compile with a power there is not", () => {
  // @ts-expect-error `pnpm check` fails here if any string is taken as a power.
  expect(() => may("checker", [], "to_chek")).toThrow();
});

it("writes the roles the features below read", () => {
  expect(jobs.map(job => rolesOf(job))).toEqual([
    ["owner"],
    ["head_curator", "moderator"],
    ["curator"],
    ["support"],
    ["finance"],
    ["support"],
  ]);
  expect(rolesOf("help", ["to_check", "safety", "record", "set_up"])).toEqual(["support", "curator", "moderator"]);
  expect(rolesOf("read_only", ["money", "help"])).toEqual(["support", "finance"]);
});

it("gives every room a name, in the room list's order", () => {
  expect([...Object.keys(ROOMS), "sign_in"]).toEqual(Object.keys(pickStaffWords("en").rooms));
});

it("lists the rooms each job may open, and what a tick adds", () => {
  const desk = "desk",
    own = ["first_week", "practice", "how", "record"];
  const seen = {
    owner: Object.keys(ROOMS),
    lead: Object.keys(ROOMS).filter(room => ROOMS[room as Room] !== "owner"),
    checker: [desk, "find", "games", "money_held", "reports", "held", "safety", "ai", ...own],
    help: [desk, "find", "help", ...own],
    money: [desk, "find", "help", "money", "money_held", ...own],
    read_only: [desk, "money", ...own],
  };
  for (const job of jobs) expect(roomsOf(job, []) as string[], job).toEqual(seen[job]);
  expect(roomsOf("read_only", ["to_check", "set_up"]) as string[]).toEqual([desk, "games", "money", "set_up", ...own]);
  // Strikes are given on the account page, so whoever has Reports and safety can open one.
  expect(roomsOf("read_only", ["safety"]) as string[]).toEqual([
    desk,
    "find",
    "money",
    "reports",
    "held",
    "safety",
    ...own,
  ]);
  // The money tick opens Money, and not what a Checker holds.
  expect(roomsOf("help", ["money"]) as string[]).toEqual([desk, "find", "help", "money", ...own]);
  expect([roomAddress("set_up"), roomAddress("desk")]).toEqual(["/staff/set-up", "/staff/desk"]);
});

it("knows the room of every staff address", () => {
  for (const room of Object.keys(ROOMS) as (keyof typeof ROOMS)[]) expect(roomAt(roomAddress(room))).toBe(room);
  for (const [address, room] of [
    ["/staff/accounts/[id=id]", "find"],
    ["/staff/games/[slug]", "games"],
    ["/staff/games/[slug]/languages", "games"],
    ["/staff/store/[listing=id]", "games"],
    ["/staff/reports/page/[handle]", "reports"],
    ["/staff/people/[id=id]", "people"],
    ["/staff/how/[page]", "how"],
    ["/staff/money/payments/[payment=id]", "money"],
    ["/staff/money-held", "money_held"],
    ["/staff/money-held/plays", "money_held"],
    ["/staff", undefined],
    [null, undefined],
  ] as const)
    expect(roomAt(address), String(address)).toBe(room);
});
