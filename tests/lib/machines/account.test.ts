import { afterEach, expect, it, mock, spyOn } from "bun:test";
import { mark } from "../../../src/features/actions/actions.browser.ts";
import {
  AS_HEADER,
  checkAccount,
  onOutdated,
  pressedAs,
  showAccount,
  shownAccount,
} from "../../../src/lib/machines/account.ts";

afterEach(() => showAccount(undefined));

it("is the person themselves until the page shows a studio", () => {
  expect(shownAccount()).toBe("me");
  showAccount("fern");
  expect(shownAccount()).toBe("fern");
  showAccount(undefined);
  expect(shownAccount()).toBe("me");
});

it("keeps the account a press was made as, however late it goes and whatever the page shows by then", () => {
  showAccount("fern");
  expect(pressedAs("one")).toBe("fern");
  showAccount(undefined);
  expect(pressedAs("one")).toBe("fern");
  expect(pressedAs("two")).toBe("me");
});

it("says the page is out of date only when the server says that the account changed", () => {
  const tell = mock(() => {});
  onOutdated(tell);
  const changed = { [AS_HEADER]: "changed" };
  for (const [status, headers] of [
    [200, changed],
    [409, {}],
    [500, {}],
  ] as const)
    checkAccount(new Response(null, { status, headers }));
  expect(tell).not.toHaveBeenCalled();
  const answer = new Response(null, { status: 409, headers: changed });
  expect(checkAccount(answer)).toBe(answer);
  expect(tell).toHaveBeenCalledTimes(1);
});

it("says it with every press, and again with the same press sent again", async () => {
  using fetched = spyOn(globalThis, "fetch").mockImplementation((async () =>
    Response.json({ on: true, count: 1 })) as never);
  showAccount("fern");
  await mark("moss-runner", "like", "a-press", true);
  showAccount(undefined);
  await mark("moss-runner", "like", "a-press", true);
  const said = fetched.mock.calls.map(([, init]) => new Headers((init as RequestInit).headers).get(AS_HEADER));
  expect(said).toEqual(["fern", "fern"]);
});
