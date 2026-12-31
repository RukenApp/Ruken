// A service outside Ruken that takes a call and never answers: whoever waits is let go when the wait budget ends, and so
// is the hourly job. The budget is cut short here, and `silent` answers nothing until the call is given up.
import { afterEach, beforeEach, expect, it, spyOn } from "bun:test";
import { generateKeyPairSync } from "node:crypto";
import { DiditAgeVerifier } from "../../../src/features/accounts/didit.ts";
import { githubOf } from "../../../src/features/gamefiles/github.ts";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import { createResendMailer, mailFailureCode } from "../../../src/lib/server/mail.ts";
import { createTwilioTexter, textFailureCode } from "../../../src/lib/server/text.ts";
import { TestClock } from "../../support/test-clock.ts";

const clock = new TestClock("2026-12-31T00:00:00Z");
const real = AbortSignal.timeout.bind(AbortSignal);
let timeout: ReturnType<typeof spyOn<typeof AbortSignal, "timeout">>;
beforeEach(() => {
  timeout = spyOn(AbortSignal, "timeout").mockImplementation(() => real(5));
});
afterEach(() => {
  timeout.mockRestore();
});

const silent = (_: unknown, init?: RequestInit) =>
  new Promise<Response>((_answer, giveUp) => {
    init?.signal?.addEventListener("abort", () => {
      giveUp(init.signal!.reason as Error);
    });
  });
const failure = (call: Promise<unknown>) =>
  call.then(
    () => "answered",
    (error: unknown) => error,
  );

it("gives up on a mail, a text and an age check that get no answer", async () => {
  const mail = createResendMailer({ apiKey: "k", from: "f", allowlist: undefined, fetch: silent });
  expect(mailFailureCode(await failure(mail.send({ to: "a@b.test", subject: "Hello", text: "Hi." })))).toBe(
    "RESEND no answer in time",
  );
  const text = createTwilioTexter({
    accountSid: "AC1",
    apiKey: "SK1",
    apiSecret: "secret",
    services: { account: "MG-account", news: "MG-news" },
    verifyService: "VA1",
    allowlist: undefined,
    fetch: silent,
  });
  expect(textFailureCode(await failure(text.send({ to: "+13125551234", line: "news", body: "Hi." })))).toBe(
    "TWILIO no answer in time",
  );
  const age = new DiditAgeVerifier({ apiKey: "k", workflowId: "w", webhookSecret: "s" }, clock, silent);
  expect(await failure(age.startSession({ userId: "one", returnUrl: "https://example.test/" }))).toBeInstanceOf(Error);
  expect(timeout.mock.calls).toEqual([[WAIT_BUDGET_MS], [WAIT_BUDGET_MS], [WAIT_BUDGET_MS]]);
});

it("says GitHub isn't answering when it never does", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const github = {
    appId: "test",
    clientId: "client",
    appSlug: "sample",
    clientSecret: "synthetic",
    privateKey: privateKey.export({ format: "pem", type: "pkcs1" }).toString(),
  };
  const auth = { production: true, secret: "synthetic", baseURL: "https://example.test" };
  const client = await githubOf({ auth, github }, clock, silent);
  await expect(client.connectionOf("test")).rejects.toMatchObject({
    message: "GitHub isn't answering right now. Try again in a minute.",
  });
});
