import { expect, it, mock, spyOn } from "bun:test";
import { readFileSync } from "node:fs";
import { address } from "../../support/worker.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { mayLockPosts } from "../../../src/features/looks/looks.ts";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { SEEDED_QUESTIONS } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { UNSAFE_TEST_HOST } from "../../../src/lib/server/link-check.ts";
import { POST_LOCK_SINCE } from "../../../src/lib/server/post-lock.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";

it("reads the connection address in the request that first queries the shared client", async () => {
  // Bun runs the Node client. The Worker client expects workerd to supply compiled Wasm.
  await mock.module(
    "../../../src/lib/server/generated/prisma/client.ts",
    () => import("../../support/generated/prisma/client.ts"),
  );
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const seen: string[] = [];
  const connect = spyOn(PrismaPg.prototype, "connect").mockImplementation(async function (this: PrismaPg) {
    seen.push((this as unknown as { config: { connectionString: string } }).config.connectionString);
    throw new Error("stop before opening a socket");
  });
  try {
    const query = (url: string) =>
      address.run(url, async () => {
        const { root, client, afterAnswer } = rootOf();
        await Promise.resolve();
        const handle = databasePerRequest(client, afterAnswer);
        await handle({
          event: {} as never,
          resolve: async () => {
            await root.askDatabase().catch(() => {});
            return new Response();
          },
        });
      });
    await Promise.all([query("postgres://localhost/one"), query("postgres://localhost/two")]);
    expect(seen.sort()).toEqual(["postgres://localhost/one", "postgres://localhost/two"]);
  } finally {
    connect.mockRestore();
  }
});

it("names a production encoder by the original clip key and leaves previews unbound", async () => {
  const { env } = await import("cloudflare:workers");
  const bindings = env as { ENCODER?: unknown };
  const streamed: string[][] = [];
  bindings.ENCODER = {
    idFromName: (name: string) => "object-" + name,
    get: (id: string) => ({
      async stream(key: string) {
        streamed.push([id, key]);
      },
      async line(key: string) {
        streamed.push([id, key]);
      },
    }),
  };
  try {
    const { rootOf } = await import("../../../src/lib/server/root.ts");
    expect(rootOf("https://preview.test", false).root.encoder).toBeNull();
    const { root } = rootOf();
    for (const key of ["a", "b", "a"]) await root.encoder!.stream(key);
    expect(streamed).toEqual([
      ["object-a", "a"],
      ["object-b", "b"],
      ["object-a", "a"],
    ]);
    for (const key of ["fan/a", "fan/b"]) await root.encoder!.line(key);
    expect(streamed.slice(3)).toEqual([
      ["object-fan-clips", "fan/a"],
      ["object-fan-clips", "fan/b"],
    ]);
  } finally {
    delete bindings.ENCODER;
  }
});

it("uses the bound send rules and stands in for an absent or unavailable service", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const { env } = await import("cloudflare:workers");
  const bindings = env as { PRIVATE?: unknown };
  const limits = () => rootOf().root.sendLimits();
  const fallback = {
    rules: [
      { name: "hour", rule: { max: 60, windowMs: 3600000 } },
      { name: "day", rule: { max: 300, windowMs: 86400000 } },
    ],
  };
  expect(await limits()).toEqual(fallback);
  try {
    const custom = { rules: [{ name: "test", rule: { max: 2, windowMs: 3000 } }] };
    bindings.PRIVATE = { sendLimits: async () => custom };
    expect(await limits()).toEqual(custom);
    bindings.PRIVATE = { sendLimits: async () => ({ rules: [] }) };
    expect(await limits()).toEqual(fallback);
    bindings.PRIVATE = {
      sendLimits: async () => {
        throw new Error();
      },
    };
    expect(await limits()).toEqual(fallback);
    // One that never answers holds nobody up.
    bindings.PRIVATE = { sendLimits: () => new Promise(() => {}) };
    expect(await limits()).toEqual(fallback);
  } finally {
    delete bindings.PRIVATE;
  }
});

/** The four ports of the staff slice, as one Root hands them out. */
const portsOf = ({ root }: { root: AppRoot }) => ({
  decisions: root.ai.decisions,
  writer: root.ai.writer,
  pictures: root.pictures,
  links: root.links,
});
const namesOf = (made: { root: AppRoot }): Record<string, string> =>
  Object.fromEntries(Object.entries(portsOf(made)).map(([port, { name }]) => [port, name]));

it("hands production only off and local, sends nothing, and answers no fake's marker", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const { env } = await import("cloudflare:workers");
  const bindings = env as Record<string, unknown>;
  const none = { decisions: "off", writer: "off", pictures: "off", links: "local" };
  const sent = spyOn(globalThis, "fetch").mockImplementation((() => {
    throw new Error("no request may leave");
  }) as never);
  // Secrets a vendor might one day use change nothing in these four: no adapter of theirs is built that reads one.
  const vendors = ["GEMINI_API_KEY", "ANTHROPIC_API_KEY", "PICTURE_CHECK_API_KEY", "SAFE_BROWSING_API_KEY"];
  try {
    expect(namesOf(rootOf())).toEqual(none);
    for (const origin of ["https://ruken.io", "https://ruken-preview.example.test", "http://localhost:4173"])
      expect(namesOf(rootOf(origin, true))).toEqual(none);
    for (const name of vendors) bindings[name] = "synthetic";
    const made = rootOf();
    expect(namesOf(made)).toEqual(none);

    const { decisions, writer, pictures, links } = portsOf(made);
    expect(await decisions.decide({ purpose: "post", rule: "", text: "[clearly bad]" })).toMatchObject({
      verdict: "unsure",
      sure: 0,
    });
    expect(await writer.write({ purpose: "ask", question: SEEDED_QUESTIONS.ask, facts: {} })).toEqual({
      cannot: "off",
    });
    const bytes = new Uint8Array(readFileSync("tests/support/pictures/refused.png"));
    expect(await pictures.check({ bytes, contentType: "image/png", kind: "photo" })).toMatchObject({
      verdict: "fine",
      saw: "not_checked",
    });
    expect(await links.check({ url: "https://" + UNSAFE_TEST_HOST + "/" })).toMatchObject({ verdict: "fine" });
    // Its key also lets Claude write makers' pages in other languages. Only a maker's press asks it.
    expect(made.root.translator.name).toBe("vendor");
    expect(rootOf("http://localhost:4173", false).root.translator.name).toBe("fake");
    expect(sent).not.toHaveBeenCalled();
  } finally {
    for (const name of vendors) delete bindings[name];
    sent.mockRestore();
  }
});

it("hands the fakes out only when it is not production, and they send nothing", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const sent = spyOn(globalThis, "fetch").mockImplementation((() => {
    throw new Error("no request may leave");
  }) as never);
  try {
    const made = rootOf("https://ruken.io", false);
    expect(namesOf(made)).toEqual({ decisions: "fake", writer: "fake", pictures: "fake", links: "fake" });
    const { decisions, writer, pictures, links } = portsOf(made);
    await decisions.decide({ purpose: "post", rule: "", text: "[clearly bad]" });
    await writer.write({ purpose: "ask", question: SEEDED_QUESTIONS.ask, facts: {} });
    await pictures.check({ bytes: new Uint8Array([1]), contentType: "image/png", kind: "photo" });
    await links.check({ url: "https://example.org/" });
    expect(sent).not.toHaveBeenCalled();
  } finally {
    sent.mockRestore();
  }
});

it("calls OpenAI only in production with its key, and gives that key to nothing else", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const bindings = (await import("cloudflare:workers")).env as { OPENAI_API_KEY?: string };
  const sent = spyOn(globalThis, "fetch").mockImplementation((() => {
    throw new Error("no request may leave");
  }) as never);
  try {
    for (const key of [undefined, ""]) {
      bindings.OPENAI_API_KEY = key;
      expect(rootOf().root.looker).toEqual({ name: "off" });
    }
    bindings.OPENAI_API_KEY = "made-up-key";
    const made = rootOf();
    expect(made.root.looker.name).toBe("vendor");
    expect(namesOf(made)).toEqual({ decisions: "off", writer: "off", pictures: "off", links: "local" });
    expect(JSON.stringify([made.root.looker, made.root.ai, made.root.uses])).not.toContain("made-up-key");
    expect(rootOf("https://preview.test", false).root.looker.name).toBe("fake");
    expect(sent).not.toHaveBeenCalled();
  } finally {
    delete bindings.OPENAI_API_KEY;
    sent.mockRestore();
  }
});

it("says whether each outside service has a key, and never the key", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const bindings = (await import("cloudflare:workers")).env as { TWILIO_API_KEY?: string },
    before = bindings.TWILIO_API_KEY;
  try {
    bindings.TWILIO_API_KEY = "made-up-key";
    expect([rootOf().root.uses.twilio, rootOf("https://preview.test", false).root.uses.twilio]).toEqual([true, false]);
    expect(Object.values(rootOf().root.uses).every(used => typeof used === "boolean")).toBe(true);
    delete bindings.TWILIO_API_KEY;
    expect(rootOf().root.uses.twilio).toBe(false);
  } finally {
    if (before === undefined) delete bindings.TWILIO_API_KEY;
    else bindings.TWILIO_API_KEY = before;
  }
});

it("derives the seal's key and the banned phones' key from the auth secret, each under its own salt", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const { env } = await import("cloudflare:workers");
  const bindings = env as { BETTER_AUTH_SECRET?: string; LASTING_SECRET?: string };
  /** The same key worked out by Web Crypto, which the seal uses. */
  async function expected(secret: string, salt: string) {
    const bytes = (text: string) => new TextEncoder().encode(text);
    const from = await crypto.subtle.importKey("raw", bytes(secret), "HKDF", false, ["deriveBits"]);
    return new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: "HKDF", hash: "SHA-256", salt: bytes(salt), info: bytes("v1") },
        from,
        256,
      ),
    );
  }
  const before = bindings.BETTER_AUTH_SECRET;
  try {
    for (const secret of ["synthetic-secret-one", "synthetic-secret-two"]) {
      bindings.BETTER_AUTH_SECRET = secret;
      for (const production of [true, false]) {
        const { root } = rootOf("https://ruken.io", production);
        expect(root.staff.sealKey).toEqual(await expected(secret, "ruken-staff-code-app"));
        expect(root.bans.phoneKey).toEqual(await expected(secret, "ruken-banned-phone"));
        expect(root.looks.saidKey).toEqual(await expected(secret, "ruken-look-fingerprint"));
        expect(root.staff.sealKey).not.toEqual(root.bans.phoneKey);
        expect(root.staff.sealKey).toHaveLength(32);
      }
    }
    // The secret of sign-ins changed since: what is kept under the others is still found.
    bindings.LASTING_SECRET = "synthetic-secret-one";
    const { root } = rootOf();
    expect(root.auth).toMatchObject({ secret: "synthetic-secret-two", lasting: "synthetic-secret-one" });
    expect(root.staff.sealKey).toEqual(await expected("synthetic-secret-one", "ruken-staff-code-app"));
    expect(root.bans.phoneKey).toEqual(await expected("synthetic-secret-one", "ruken-banned-phone"));
  } finally {
    delete bindings.LASTING_SECRET;
    if (before === undefined) delete bindings.BETTER_AUTH_SECRET;
    else bindings.BETTER_AUTH_SECRET = before;
  }
});

it("lets nobody lock a post, a message or what is in a game until the live Privacy page says what that keeps, in production and on a preview", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  for (const production of [true, false])
    expect(mayLockPosts(rootOf("https://ruken.io", production).root.looks)).toBe(POST_LOCK_SINCE !== null);
  expect([null, "2027-01-31"].map(postLockSince => mayLockPosts({ postLockSince }))).toEqual([false, true]);

  const waiting = readFileSync("src/lib/words/legal/en.ts", "utf8").includes(
    "NOT LIVE YET (words that could harm a child)",
  );
  // It has to name everything that staff can lock then.
  const all =
    /other things that could harm a child, [^"]*: a review, an answer, a talk, a reply, a message to a maker, your name, your line, a link, or a clip or picture in your game or in its store\b/;
  expect(POST_LOCK_SINCE !== null).toBe(!waiting && all.test(JSON.stringify(pickLegalWords("en").privacy)));
  if (POST_LOCK_SINCE === null) return;
  expect(new Date(POST_LOCK_SINCE).toISOString().slice(0, 10)).toBe(POST_LOCK_SINCE);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= POST_LOCK_SINCE).toBe(true);
});

it("makes no key from an empty secret, and still builds the rest of the root", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const { env } = await import("cloudflare:workers");
  const bindings = env as { BETTER_AUTH_SECRET?: string };
  const before = bindings.BETTER_AUTH_SECRET;
  try {
    for (const secret of [undefined, "", " "]) {
      if (secret === undefined) delete bindings.BETTER_AUTH_SECRET;
      else bindings.BETTER_AUTH_SECRET = secret;
      const { root } = rootOf();
      expect(root.links.name).toBe("local");
      expect(() => root.staff.sealKey).toThrow("BETTER_AUTH_SECRET");
      expect(() => root.bans.phoneKey).toThrow("BETTER_AUTH_SECRET");
      expect(() => root.looks.saidKey).toThrow("BETTER_AUTH_SECRET");
    }
  } finally {
    if (before === undefined) delete bindings.BETTER_AUTH_SECRET;
    else bindings.BETTER_AUTH_SECRET = before;
  }
});

it("leads every email to the site, also those the hourly job sends from its own address", async () => {
  const { env } = await import("cloudflare:workers");
  const bindings = env as Record<string, unknown>,
    mine = { SITE_ORIGIN: "https://ruken.test", RESEND_API_KEY: "made-up", MAIL_FROM: "Ruken <hi@ruken.test>" };
  const before = Object.fromEntries(Object.keys(mine).map(key => [key, bindings[key]]));
  Object.assign(bindings, mine);
  const bodies: string[] = [];
  const net = spyOn(globalThis, "fetch").mockImplementation(((_: unknown, init?: RequestInit) => {
    bodies.push(init!.body as string);
    return Promise.resolve(Response.json({ id: "1" }));
  }) as unknown as typeof fetch);
  try {
    const { rootOf } = await import("../../../src/lib/server/root.ts");
    await rootOf("http://ruken.internal", true).root.mailer.send({
      to: "mia@example.com",
      subject: "News",
      text: "Hello.",
    });
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toContain("https://ruken.test");
    expect(bodies[0]).not.toContain("ruken.internal");
  } finally {
    net.mockRestore();
    for (const [key, value] of Object.entries(before))
      if (value === undefined) Reflect.deleteProperty(bindings, key);
      else bindings[key] = value;
  }
});
