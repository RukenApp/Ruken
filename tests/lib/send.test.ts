import { afterAll, afterEach, expect, it, spyOn } from "bun:test";
import { readFileSync } from "node:fs";
import { answerTo } from "../../src/features/staff/answer.ts";
import { fetchWithin, timedFetch, WAIT_BUDGET_MS } from "../../src/lib/machines/budget.ts";
import { send } from "../../src/lib/send.ts";
import { pickStaffWords } from "../../src/lib/words/staff/index.ts";
import { code, files } from "../support/source.ts";

const fetched = spyOn(globalThis, "fetch");
afterEach(() => fetched.mockReset());
afterAll(() => fetched.mockRestore());

it("sends a change with its receipt and body, and leaves both out when there are none", async () => {
  fetched.mockResolvedValue(new Response());
  await send("/api/a", { method: "PUT", id: "one", body: { on: true } }, timedFetch);
  await send("/api/b", { method: "DELETE" }, timedFetch);
  const [[, first], [, second]] = fetched.mock.calls as [[string, RequestInit], [string, RequestInit]];
  expect(Object.fromEntries(new Headers(first.headers))).toEqual({
    "content-type": "application/json",
    "idempotency-key": "one",
  });
  expect(first).toMatchObject({ method: "PUT", body: '{"on":true}' });
  expect([...new Headers(second.headers)]).toEqual([]);
  expect(second.body).toBeUndefined();
});

it("starts the time with each request, and not before", async () => {
  fetched.mockResolvedValue(new Response());
  const late = new AbortController(),
    timeout = spyOn(AbortSignal, "timeout").mockReturnValue(late.signal);
  try {
    const slow = fetchWithin(75_000);
    expect(timeout).not.toHaveBeenCalled();
    await slow("/a", { method: "POST" });
    await slow("/b");
    await timedFetch("/c");
    expect(timeout.mock.calls).toEqual([[75_000], [75_000], [WAIT_BUDGET_MS]]);
    expect(fetched.mock.calls[0]).toEqual(["/a", { method: "POST", signal: late.signal }]);
  } finally {
    timeout.mockRestore();
  }
});

it("says what came of a staff press", async () => {
  const words = pickStaffWords("en"),
    { shell, failed } = words,
    said = (status: number, body: string) => answerTo(Promise.resolve(new Response(body, { status })), words);
  expect(await said(200, '{"a":1}')).toEqual({ yes: { a: 1 } });
  expect(await said(409, '{"code":"used"}')).toEqual({ no: { code: "used" } });
  expect(await said(404, "")).toEqual({ no: { says: shell.changed } });
  expect(await said(429, "")).toEqual({ no: { says: shell.limited } });
  expect(await said(400, "")).toEqual({ no: { says: shell.nogo } });
  // It may have been kept: the server broke, its answer broke on the way, or none came.
  for (const lost of [said(503, ""), said(200, "{"), answerTo(Promise.reject(new Error("offline")), words)])
    expect(await lost).toEqual({ no: { says: failed, late: true } });
});

it("waits and sends in one place", () => {
  const having = (text: RegExp) =>
    files("src", /\.(?:ts|svelte)$/).filter(path => text.test(readFileSync(path, "utf8")) && text.test(code(path)));
  // Change number asks both whether the wait was over and whether the connection went.
  expect(having(/AbortSignal\s*\.\s*timeout/)).toEqual([
    "src/features/accounts/GettingInSheets.svelte",
    "src/lib/machines/budget.ts",
  ]);
  // The terminal's staff commands hand a page's request to the rooms, inside the server.
  expect(having(/["']Idempotency-Key["']\s*[:,]/i)).toEqual([
    "src/features/staff/rooms/terminal.ts",
    "src/lib/send.ts",
  ]);
});
