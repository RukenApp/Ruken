import { describe, expect, it, vi } from "bun:test";
import { mailHtml } from "../../../src/lib/server/mail-look.ts";
import { createResendMailer, MailError, mailFailureCode, watchedMailer } from "../../../src/lib/server/mail.ts";

// `typeof fetch` is named once, here: inside a test a local called `fetch` would be its own type.
type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const message = { to: "a@b.test", subject: "Hello", text: "Hi." };

/** A stand-in for `fetch` that answers every request with this status and records what it was asked. */
const answer = (status: number) => vi.fn<Fetch>(() => Promise.resolve(new Response("{}", { status })));

describe("createResendMailer", () => {
  it("posts the message to Resend with the key", async () => {
    const fakeFetch = answer(200);
    const mailer = createResendMailer({
      apiKey: "re_test_fake",
      from: "Ruken <hello@ruken.test>",
      allowlist: undefined,
      fetch: fakeFetch,
    });

    expect(await mailer.send(message)).toBe(true);
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer re_test_fake");
    expect(new Headers(init?.headers).get("content-type")).toBe("application/json");
    // Resend refuses a request without a User-Agent (403, error 1010).
    expect(new Headers(init?.headers).get("user-agent")).toBe("ruken");
    expect(JSON.parse(typeof init?.body === "string" ? init.body : "")).toEqual({
      from: "Ruken <hello@ruken.test>",
      to: ["a@b.test"],
      subject: "Hello",
      text: "Hi.",
      // A mail nobody drew gets the look too.
      html: mailHtml("https://ruken.io", "Hello", { lines: ["Hi."] }),
    });
  });

  it("lets a mail app stop news with one press, and says nothing of it in a mail that isn't news", async () => {
    const fakeFetch = answer(200);
    const mailer = createResendMailer({ apiKey: "k", from: "f", allowlist: undefined, fetch: fakeFetch });
    const headers = () => (JSON.parse(fakeFetch.mock.calls.at(-1)![1]!.body as string) as { headers?: object }).headers;
    await mailer.send({ ...message, stopAt: "https://ruken.io/webhooks/stop-emails/a.b" });
    expect(headers()).toEqual({
      "List-Unsubscribe": "<https://ruken.io/webhooks/stop-emails/a.b>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
    await mailer.send(message);
    expect(headers()).toBeUndefined();
  });

  it("posts to the address it is given instead of Resend's, for the journeys' stand-in", async () => {
    const fakeFetch = answer(200);
    const mailer = createResendMailer({
      apiKey: "k",
      from: "f",
      allowlist: undefined,
      apiBase: "http://127.0.0.1:12113",
      fetch: fakeFetch,
    });

    await mailer.send(message);

    expect(fakeFetch.mock.calls[0]?.[0]).toBe("http://127.0.0.1:12113/emails");
  });

  it("with an allowlist set, sends only to listed addresses (any case)", async () => {
    const fakeFetch = answer(200);
    const mailer = createResendMailer({
      apiKey: "k",
      from: "f",
      allowlist: " owner@example.test, QA@example.test ",
      fetch: fakeFetch,
    });

    expect(await mailer.send({ ...message, to: "stranger@example.test" })).toBe(false);
    expect(fakeFetch).not.toHaveBeenCalled();
    expect(await mailer.send({ ...message, to: "qa@example.test" })).toBe(true);
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });

  it("sends nothing to an address that is not on the allowlist", async () => {
    const fakeFetch = answer(200);
    const mailer = createResendMailer({
      apiKey: "k",
      from: "f",
      allowlist: "nobody@ruken.test",
      fetch: fakeFetch,
    });

    expect(await mailer.send(message)).toBe(false);
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("fails with a code and no address when Resend refuses", async () => {
    const fakeFetch = vi.fn<Fetch>(() =>
      Promise.resolve(new Response('{"message":"a@b.test is not allowed"}', { status: 422 })),
    );
    const mailer = createResendMailer({ apiKey: "k", from: "f", allowlist: undefined, fetch: fakeFetch });

    const failure = await mailer.send(message).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(MailError);
    expect(mailFailureCode(failure)).toBe("RESEND 422");
    expect((failure as Error).message).toBe("Resend answered 422");
    expect((failure as Error).message).not.toContain("a@b.test");
  });

  it("calls fetch as a plain function, which Workers require", async () => {
    // Workers throw "Illegal invocation" when fetch is called as a method of another object.
    const receivers: unknown[] = [];
    const fakeFetch = vi.fn<Fetch>(function (this: unknown) {
      receivers.push(this);
      return Promise.resolve(new Response("{}", { status: 200 }));
    });

    await createResendMailer({ apiKey: "k", from: "f", allowlist: undefined, fetch: fakeFetch }).send(message);

    expect(receivers).toEqual([undefined]);
  });
});

describe("watchedMailer", () => {
  const watched = (status: number, report: (problem: Error) => void) =>
    watchedMailer(createResendMailer({ apiKey: "k", from: "f", allowlist: undefined, fetch: answer(status) }), report);

  it("tells when mail as a whole has stopped, without the address, and still fails for the sender", async () => {
    for (const status of [400, 401, 403, 422, 429, 500, 503]) {
      const report = vi.fn<(problem: Error) => void>();
      const failure = await watched(status, report)
        .send(message)
        .catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(MailError);
      expect(report.mock.calls.map(([problem]) => problem.message)).toEqual([
        `Emails aren't going out: RESEND ${status}`,
      ]);
    }
  });

  it("says which limit was reached, or that our key or sender was refused, but nothing else of the answer", async () => {
    const report = vi.fn<(problem: Error) => void>();
    const refusal = (status: number, name: string, said = "a@b.test") =>
      watchedMailer(
        createResendMailer({
          apiKey: "k",
          from: "f",
          allowlist: undefined,
          fetch: () => Promise.resolve(new Response(JSON.stringify({ name, message: said }), { status })),
        }),
        report,
      )
        .send(message)
        .catch(() => {});
    await refusal(429, "daily_quota_exceeded");
    await refusal(400, "validation_error", "API key is invalid");
    await refusal(422, "validation_error", "Invalid `to` field: a@b.test");
    await refusal(403, "a@b.test");
    expect(report.mock.calls.map(([problem]) => problem.message)).toEqual([
      "Emails aren't going out: RESEND 429 daily_quota_exceeded",
      "Emails aren't going out: RESEND 400 validation_error",
      "Emails aren't going out: RESEND 403",
    ]);
  });

  it("says nothing of a mail that went, or of one address that was refused", async () => {
    const report = vi.fn<(problem: Error) => void>();
    expect(await watched(200, report).send(message)).toBe(true);
    const refused = Response.json({ name: "validation_error", message: "Invalid `to` field." }, { status: 422 });
    const one = createResendMailer({
      apiKey: "k",
      from: "f",
      allowlist: undefined,
      fetch: () => Promise.resolve(refused),
    });
    await expect(watchedMailer(one, report).send(message)).rejects.toBeInstanceOf(MailError);
    expect(report).not.toHaveBeenCalled();
  });

  it("tells when the mail service can't be reached, and never passes on the error's own words", async () => {
    const report = vi.fn<(problem: Error) => void>();
    const lost = { send: () => Promise.reject(new Error("no answer for a@b.test")) };
    await expect(watchedMailer(lost, report).send(message)).rejects.toThrow("no answer");
    expect(report.mock.calls.map(([problem]) => problem.message)).toEqual(["Emails aren't going out: unknown error"]);
  });
});

describe("mailFailureCode", () => {
  it("gives the error's code and the reply's status, never the message with the address", () => {
    const rejected = Object.assign(new Error("550 5.1.1 <pat@example.test>: Recipient address rejected"), {
      code: "EENVELOPE",
      responseCode: 550,
    });
    expect(mailFailureCode(rejected)).toBe("EENVELOPE 550");
    expect(mailFailureCode(Object.assign(new Error("connect ECONNREFUSED"), { code: "ESOCKET" }))).toBe("ESOCKET");
  });

  it("says unknown error for anything without a code", () => {
    expect(mailFailureCode(new Error("pat@example.test"))).toBe("unknown error");
    expect(mailFailureCode("pat@example.test")).toBe("unknown error");
  });
});
