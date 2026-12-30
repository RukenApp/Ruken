import { expect, it } from "bun:test";
import { shutRoom } from "../../../src/features/staff/ask-rooms.ts";
import { roomsOf, type StaffJob } from "../../../src/features/staff/jobs.ts";
import { upNow } from "../../../src/features/staff/rooms/set-up.ts";

const shut = (question: string, job: StaffJob) => shutRoom(question, roomsOf(job, []));

it.each([
  ["How many reports are open?", "help", "reports"],
  ["How many reports are open?", "checker", null],
  ["What did we spend this month?", "lead", "owner"],
  ["What did we spend this month?", "owner", null],
  ["Who got a strike last week?", "money", "safety"],
  ["Are any games waiting?", "help", "games"],
  ["Which switches are off?", "checker", "set_up"],
  ["Who is on staff?", "checker", "people"],
  ["Any children’s safety cases?", "lead", "child_safety"],
  ["How many refunds last week?", "read_only", "find"],
  ["How many refunds last week?", "help", null],
  ["What’s the AI’s limit?", "help", "ai"],
  ["How many members are left-handed?", "read_only", null],
  ["Which banner is best?", "read_only", null],
] as const)("%s from %s is about %s", (question, job, room) => {
  expect(shut(question, job)).toBe(room);
});

it("finds the shut room behind one that is open", () => {
  expect(shut("Are there more reports than strikes, and what did they cost?", "checker")).toBe("owner");
});

it("a tick opens its room for a question too", () => {
  expect(shutRoom("How many reports are open?", roomsOf("help", ["safety"]))).toBeNull();
});

const services = (
  names: Record<"decisions" | "writer" | "pictures" | "links", string>,
  askDatabase = async () => {},
) => {
  const of = (name: keyof typeof names) => ({ name: names[name], key: "never shown" });
  return upNow(
    {
      askDatabase,
      ai: { decisions: of("decisions"), writer: of("writer") },
      pictures: of("pictures"),
      links: of("links"),
    } as never,
    "free",
  );
};
it("says how each part of Ruken is, by the kind of service alone", async () => {
  const live = await services({ decisions: "off", writer: "off", pictures: "off", links: "local" });
  expect(live.services).toEqual({
    site: "working",
    database: "working",
    decisions: "resting",
    writer: "resting",
    pictures: "unchecked",
    links: "rules",
    looks: "free",
  });
  expect(JSON.stringify(live)).not.toContain("never shown");
  expect(
    (await services({ decisions: "fake", writer: "vendor", pictures: "fake", links: "vendor" })).services,
  ).toMatchObject({ decisions: "practice", writer: "working", pictures: "practice", links: "working" });
});
it("says when the database does not answer", async () => {
  const { services: now } = await services(
    { decisions: "off", writer: "off", pictures: "off", links: "local" },
    async () => {
      throw new Error("no");
    },
  );
  expect([now.database, now.site]).toEqual(["down", "working"]);
});
