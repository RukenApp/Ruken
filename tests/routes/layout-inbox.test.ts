import { expect, mock, spyOn, test } from "bun:test";

mock.module("$app/env", () => ({ version: "test" }));
mock.module("../../src/lib/server/generated/prisma/client.ts", () => import("../support/generated/prisma/client.ts"));
const inbox = await import("../../src/features/inbox/inbox.ts");
const { COVERED_SINCE } = await import("../../src/features/kit/kit.ts");
const { load } = await import("../../src/routes/+layout.server.ts");

const member = { userId: "private-member", ageBand: "adult" };
const opensAt = new Date("2026-12-20");

async function layout(viewer: typeof member | null, more: object = {}, production = false) {
  const depends = mock(() => {});
  const url = new URL("https://example.test/feed");
  const root = {
    opensAt,
    hides: new Set(),
    placeOf: () => ({}),
    services: { sentryDsn: "", posthogKey: "", visitsToken: "" },
    auth: { production },
  };
  const data = await load({
    depends,
    url,
    request: new Request(url),
    locals: { viewer, person: viewer, choiceOf: viewer?.userId ?? null, root, hides: root.hides, ...more },
    cookies: { get: () => undefined },
  } as never);
  expect(depends).toHaveBeenCalledWith("inbox:new");
  return data;
}

test("a visitor gets no dot without an inbox query", async () => {
  using count = spyOn(inbox, "inboxNew").mockResolvedValue(3);
  expect(await layout(null)).toMatchObject({ inboxNew: 0 });
  expect(count).not.toHaveBeenCalled();
});

test("the bell counts notices for this viewer at the configured opening", async () => {
  using count = spyOn(inbox, "inboxNew").mockResolvedValue(3);
  expect(await layout(member)).toMatchObject({ inboxNew: 3 });
  expect(count).toHaveBeenCalledWith(member, { opensAt, production: false, hides: new Set() });
});

test("a page knows whose events a no deletes without their id, and of none while Ruken keeps none", async () => {
  using count = spyOn(inbox, "inboxNew").mockResolvedValue(0);
  const { eventsOf } = (await layout(member)) as { eventsOf: string };
  expect(eventsOf).toMatch(/^[0-9a-f]{32}$/);
  // Someone who is held or leaving has no viewer, and still a choice.
  expect(await layout(null, { choiceOf: member.userId })).toMatchObject({ inboxNew: 0, eventsOf });
  expect(((await layout({ ...member, userId: "other" })) as { eventsOf: string }).eventsOf).not.toBe(eventsOf);
  expect(await layout(null)).toMatchObject({ eventsOf: null });
  expect(await layout(member, {}, true)).toMatchObject({ eventsOf: COVERED_SINCE === null ? null : eventsOf });
  expect(count).toHaveBeenCalled();
});

test("a failed count leaves the feed available and logs only the error name", async () => {
  using log = spyOn(console, "error").mockImplementation(() => {});
  log.mockClear();
  using count = spyOn(inbox, "inboxNew").mockRejectedValue(new TypeError("private-member query failed"));
  expect(await layout(member)).toMatchObject({ signedIn: true, inboxNew: 0 });
  expect(count).toHaveBeenCalledTimes(1);
  expect(log.mock.calls).toEqual([["inbox:new", "TypeError"]]);
});
