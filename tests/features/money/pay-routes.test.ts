import { expect, it } from "bun:test";
import { FORM_DONE } from "../../../src/features/studio/money/form.ts";
import { POST as sure } from "../../../src/routes/api/money/sure/+server.ts";
import { POST as openBank, PUT as finishBank } from "../../../src/routes/api/money/pay/bank/+server.ts";
import { PUT as saveWallet } from "../../../src/routes/api/money/pay/wallet/+server.ts";
import { PUT as confirm } from "../../../src/routes/api/money/pay/confirm/+server.ts";
import { PUT as again } from "../../../src/routes/api/money/pay/again/+server.ts";
import { POST as openTax } from "../../../src/routes/api/money/tax/+server.ts";
import { GET as done } from "../../../src/routes/studio/money/pay/done/+server.ts";
import { GET as testForm, POST as sendTestForm } from "../../../src/routes/studio/money/pay/test-form/+server.ts";
import { load as pay } from "../../../src/routes/studio/money/pay/+page.server.ts";
import { load as add } from "../../../src/routes/studio/money/pay/add/+page.server.ts";
import { load as tax } from "../../../src/routes/studio/money/tax/+page.server.ts";

// Nothing here has a database: a press that is refused must be refused before it could ask for one.
const origin = "https://test.ruken.invalid",
  viewer = { userId: "maker", sessionId: "session" };
type Handler = (event: never) => unknown;
const COMMANDS: [name: string, handler: Handler, good: object, wrong: object[]][] = [
  [
    "sure",
    sure,
    { password: "eight123" },
    [{ text: "true" }, { text: false }, { password: "a", code: "123456" }, { password: 1 }],
  ],
  ["open bank", openBank, { proof: "" }, [{ proof: "", back: "https://other.invalid" }]],
  ["finish bank", finishBank, { proof: "" }, [{ proof: "", token: "bank" }]],
  [
    "wallet",
    saveWallet,
    { address: "0x", proof: "" },
    [{ address: "0x" }, { address: "0x", proof: "", network: "other" }],
  ],
  ["confirm", confirm, { way: "one", proof: "" }, [{ proof: "" }]],
  [
    "again",
    again,
    { way: "one", proof: "", tryAgain: true },
    [
      { way: "one", proof: "" },
      { way: "one", proof: "", tryAgain: "true" },
    ],
  ],
  [
    "tax",
    openTax,
    { where: "us", proof: "" },
    [{ proof: "" }, { where: "Canada", proof: "" }, { where: "us", proof: "", back: "https://other.invalid" }],
  ],
];

function event({
  path = "/api/money/press",
  from = origin,
  production = false,
  who = viewer as typeof viewer | null,
  held = null as object | null,
  method = "POST",
  body = "{}",
  type = "application/json",
}) {
  const url = new URL(path, origin),
    texts = () => {
      throw new Error("A text was sent");
    };
  const request = new Request(
    url,
    method === "GET" ? {} : { method, headers: { origin: from, "content-type": type }, body },
  );
  return {
    request,
    url,
    params: {},
    setHeaders: () => {},
    getClientAddress: () => "192.0.2.1",
    locals: { viewer: who, held, root: { auth: { production }, texter: { send: texts, sendCode: texts } } },
  } as never;
}
async function press(handler: Handler, how: Parameters<typeof event>[0]) {
  const response = (await handler(event(how))) as Response;
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response;
}
const statusOf = (work: () => unknown) =>
  Promise.resolve()
    .then(work)
    .then(
      () => 200,
      (thrown: { status?: number; location?: string }) => thrown.location ?? thrown.status,
    );

it.each(COMMANDS)(
  "checks the origin, that anyone can be paid, who asks and what they send: %s",
  async (_, handler, good, wrong) => {
    const body = JSON.stringify(good);
    expect((await press(handler, { from: "https://other.invalid", body })).status).toBe(403);
    // Nobody can be paid in production, and its answer is the same to everyone and to every body.
    for (const who of [null, viewer])
      for (const sent of [body, "{"])
        expect((await press(handler, { production: true, who, body: sent })).status).toBe(404);
    expect((await press(handler, { who: null, body })).status).toBe(401);
    // Someone on hold is signed in, so they aren't told to sign in.
    expect((await press(handler, { who: null, held: viewer, body })).status).toBe(403);
    expect((await press(handler, { type: "text/plain", body })).status).toBe(415);
    expect((await press(handler, { body: JSON.stringify({ ...good, more: "x".repeat(9000) }) })).status).toBe(413);
    for (const sent of [
      "{",
      "[]",
      "{}",
      JSON.stringify({ ...good, more: 1 }),
      ...wrong.map(one => JSON.stringify(one)),
    ])
      expect((await press(handler, { body: sent })).status, sent).toBe(400);
  },
);

it("says that no wallet can have such an address before it asks for anything else", async () => {
  expect(
    await (
      await press(saveWallet, {
        body: JSON.stringify({ address: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAee", proof: "" }),
      })
    ).json(),
  ).toEqual({ outcome: "address" });
});

it("has no page about being paid while nobody can be, and asks others to sign in", async () => {
  for (const load of [pay, add, tax] as Handler[])
    for (const who of [null, viewer])
      expect(
        await statusOf(() => load(event({ path: "/studio/money/pay", method: "GET", production: true, who }))),
      ).toBe(404);
  for (const [load, path] of [
    [pay, "/studio/money/pay"],
    [add, "/studio/money/pay/add?wallet"],
    [tax, "/studio/money/tax"],
  ] as [Handler, string][])
    expect(await statusOf(() => load(event({ path, method: "GET", who: null })))).toBe(
      "/sign-in?next=" + encodeURIComponent(path),
    );
  expect((await press(done, { path: FORM_DONE, method: "GET", production: true })).status).toBe(404);
  expect((await press(done, { path: FORM_DONE, method: "GET" })).status).toBe(200);
});

it("has the pretend form only beside the pretend provider, and goes back only to Ruken", async () => {
  const path = (back: string, kind = "bank") =>
      "/studio/money/pay/test-form?" + new URLSearchParams({ form: kind, back }),
    form = { type: "application/x-www-form-urlencoded", body: "press=leave" };
  for (const [handler, how] of [
    [testForm, { method: "GET" }],
    [sendTestForm, form],
  ] as [Handler, object][]) {
    for (const who of [null, viewer])
      expect((await press(handler, { ...how, path: path(FORM_DONE), production: true, who })).status).toBe(404);
    expect((await press(handler, { ...how, path: path(FORM_DONE), who: null })).status).toBe(401);
    for (const back of ["https://other.invalid/", "//other.invalid", "javascript:alert(1)"])
      expect((await press(handler, { ...how, path: path(back) })).status, back).toBe(404);
  }
  expect(
    (await press(testForm, { path: path(origin + FORM_DONE), method: "GET" })).headers.get("content-security-policy"),
  ).toContain("frame-ancestors 'self'");
  expect((await press(sendTestForm, { ...form, path: path(FORM_DONE), from: "https://other.invalid" })).status).toBe(
    403,
  );
  const left = await press(sendTestForm, { ...form, path: path(origin + FORM_DONE) });
  expect([left.status, left.headers.get("location")]).toEqual([303, origin + FORM_DONE]);
  for (const body of [
    "press=save&end=44&story=fine&check=passed",
    "press=save&end=4410&story=other&check=passed",
    "press=save&end=4410&story=fine",
    "",
  ])
    expect((await press(sendTestForm, { ...form, body, path: path(FORM_DONE) })).status, body).toBe(400);
  // The tax form is the same page with other questions, and takes no answer of the bank's.
  const asked = await press(testForm, { path: path(FORM_DONE, "tax"), method: "GET" });
  expect(await asked.text()).toContain("What happens to the form");
  for (const body of ["press=send", "press=send&tax=none", "press=save&end=4410&story=fine&check=passed"])
    expect((await press(sendTestForm, { ...form, body, path: path(FORM_DONE, "tax") })).status, body).toBe(400);
  for (const [handler, how] of [
    [testForm, { method: "GET" }],
    [sendTestForm, form],
  ] as [Handler, object][])
    expect((await press(handler, { ...how, path: path(FORM_DONE, "other") })).status).toBe(404);
});
