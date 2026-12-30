import { afterAll, beforeAll, expect, it as test, mock, spyOn } from "bun:test";
import { createHmac } from "node:crypto";
import { address } from "../support/worker.ts";
import { fileAddress, seenPosts, type SignedPost } from "../../src/features/creators/creators.ts";
import type { StaffJob } from "../../src/features/record/record.ts";
import { systemClock } from "../../src/lib/clock.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { clipIn, creatorWorld, moveClip } from "../support/fan-clips.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";
import { TestClock } from "../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";

// Every road to a fan clip's file: section 3.3 of the Slice 10a spec. A request goes through the site's own hook and then its route.
const origin = "http://localhost:4173",
  secret = "ruken-synthetic-preview-accounts-only",
  id = "/media/fan/[post=id]/[round]/[file]";
/** Nobody listens there, so whoever asks the database anything fails. */
const nowhere = "postgres://nobody:nothing@127.0.0.1:1/nothing";
const auth = { production: false, baseURL: origin, secret },
  files = new MemoryFileStore();
const siteClient = "../../src/lib/server/generated/prisma/client.ts",
  built = { ...(await import(siteClient)) };
const it = (title: string, body: () => Promise<void>) => test(title, body, 60_000);
let database: TestDatabase, db: TestDatabase["prisma"];
let withRequest: <T>(store: object, work: () => T) => T;
let handle: typeof import("../../src/hooks.server.ts").handle,
  GET: typeof import("../../src/routes/media/fan/[post=id]/[round]/[file]/+server.ts").GET;

beforeAll(async () => {
  mock.module("$app/env", () => ({ version: "test" }));
  // As in `tests/features/staff/gate.pg.ts`: only the client's class changes, and it is put back.
  const { PrismaClient } = await import("../support/generated/prisma/client.ts");
  mock.module(siteClient, () => ({ ...built, PrismaClient }));
  ({ handle } = await import("../../src/hooks.server.ts"));
  ({ GET } = await import("../../src/routes/media/fan/[post=id]/[round]/[file]/+server.ts"));
  ({ with_request_store: withRequest } = await import("@sveltejs/kit/internal/server" as string));
  database = await startTestDatabase();
  db = database.prisma;
  await creatorWorld(db, "tim");
  for (const userId of ["creator", "viewer", "tim"])
    await db.session.create({
      data: { id: userId + "-session", userId, token: userId, expiresAt: new Date(Date.now() + 864e5) },
    });
}, 60_000);
afterAll(async () => {
  mock.module(siteClient, () => built);
  await database?.stop();
});

const cookieOf = (who: string | null) => who && who + "." + createHmac("sha256", secret).update(who).digest("base64");
const at = (ms: number) => new TestClock(new Date(Date.now() + ms).toISOString());
/** An address that was made this long ago for them. */
const made = (post: string, who: string | null, ago = 0, file = "240.mp4") =>
  fileAddress({ auth }, { post, round: 1, files: "signed" } as unknown as SignedPost, file, cookieOf(who), at(-ago));
const TOO_OLD = 5 * 60_000 + 1000;
/** A clip in this state, with every file that one can have. */
async function clip(...state: Parameters<typeof clipIn>[1][]) {
  const post = await clipIn(db, state[0] ?? "shown");
  for (const name of [
    "original.mp4",
    "mp4/original/240.mp4",
    "mp4/original/poster.jpg",
    "mp4/original/facts.json",
    "mp4/original/look/001.jpg",
  ])
    await files.put(`fan/${post}/1/${name}`, new TextEncoder().encode("0123456789"));
  return post;
}

type Visit = {
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  host?: string;
  beforeRoute?: (locals: App.Locals) => void;
};
/** What this address answers to somebody's browser. */
async function visit(
  path: string,
  who: string | null,
  { url = database.url, method = "GET", headers = {}, host = origin, beforeRoute }: Visit = {},
) {
  const to = new URL(host + path),
    cookie = cookieOf(who),
    [, , , post, round, file, ...extra] = to.pathname.split("/");
  const event = {
    url: to,
    route: { id: extra.length ? "/media/[...key]" : id },
    params: { post, round, file },
    isDataRequest: false,
    locals: {} as App.Locals,
    setHeaders() {},
    cookies: {
      get: (name: string) => (name === "rk_session" ? (cookie ?? undefined) : undefined),
      set() {},
      delete() {},
      parse: (line: string) => ({ name: line.split("=")[0] }),
    },
    request: new Request(to, {
      method,
      headers: { ...(cookie && { cookie: "rk_session=" + encodeURIComponent(cookie) }), ...headers },
    }),
  };
  const resolve = async ({ locals }: typeof event) => {
    locals.root = { ...locals.root, files };
    beforeRoute?.(locals);
    if (extra.length) {
      const media = await import("../../src/routes/media/[...key]/+server.ts");
      return media.GET({ ...event, params: { key: to.pathname.slice("/media/".length) } } as never);
    }
    if (method === "POST") {
      // Ask Kit itself how it handles a method the endpoint doesn't export.
      const endpoint = await import("../../src/routes/media/fan/[post=id]/[round]/[file]/+server.ts");
      const kit = new URL("src/runtime/server/endpoint.js", import.meta.resolve("@sveltejs/kit/package.json"));
      // Bun has no Vite-generated manifest. Kit needs it only to look up prerendered paths.
      mock.module(new URL("./internal.js", kit).pathname, () => ({ manifest: { prerendered_routes: new Set() } }));
      const { render_endpoint } = await import(kit.href);
      return render_endpoint(event, {}, endpoint) as Promise<Response>;
    }
    return GET(event as never);
  };
  const tracing = { record_span: ({ fn }: { fn: (span: unknown) => unknown }) => fn({}) };
  return address.run(url, () =>
    withRequest({ event, state: { tracing } }, async () => handle({ event, resolve } as never)),
  );
}
/** Whether it asks the database anything. */
const asks = (path: string, who: string | null) =>
  visit(path, who, { url: nowhere }).then(
    () => false,
    () => true,
  );
/** The same route for somebody on staff, whose session has a room of its own to be tested in. */
async function atWork(job: StaffJob, post: string, { production = false, path = made(post, null, TOO_OLD) } = {}) {
  const url = new URL(origin + path),
    locals = {
      root: { files, auth: { ...auth, production } },
      viewer: null,
      staff: { userId: "maker", job, ticks: [] },
    };
  return databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () =>
      GET({
        url,
        locals,
        params: { post, round: "1", file: "240.mp4" },
        cookies: { get: () => undefined },
        request: new Request(url),
      } as never),
  });
}
const keeps = (response: Response) => [response.status, response.headers.get("cache-control")];
const five = "private, max-age=300, must-revalidate",
  nothing = "private, no-store",
  gone = [404, "no-store"];
const report = (
  postId: string,
  userId = "viewer",
  more: { reason?: string; closedAt?: Date; closedAs?: string } = {},
) =>
  db.creatorReport.create({
    data: { postId, userId, reason: "child", madeAt: new Date(), changedAt: new Date(), ...more },
  });

it("honours the hook's decision if the address expires before the handler runs, with no cache time left", async () => {
  const path = made(await clip(), "viewer"),
    until = Number(new URL(origin + path).searchParams.get("until"));
  const time = spyOn(systemClock, "epochMs").mockReturnValue(until - 1);
  try {
    const answer = await visit(path, "viewer", {
      url: nowhere,
      beforeRoute(locals) {
        expect(locals.fanAddressUntil).toBe(until);
        time.mockReturnValue(until);
      },
    });
    expect(keeps(answer)).toEqual([200, "private, max-age=0, must-revalidate"]);
  } finally {
    time.mockRestore();
  }
});

it("refuses POST and the storage path, and stays shut without a signing secret", async () => {
  const post = await clip(),
    path = made(post, null);
  files.reads.length = 0;
  expect((await visit(path, null, { method: "POST", url: nowhere })).status).toBe(405);
  expect(keeps(await visit(`/media/fan/${post}/1/mp4/original/240.mp4`, null, { url: nowhere }))).toEqual(gone);
  const response = await visit(path, null, {
    host: "https://ruken.io",
    url: nowhere,
    beforeRoute(locals) {
      expect(locals.root.auth.secret).toBe("");
    },
  });
  expect(keeps(response)).toEqual(gone);
  expect([response.headers.get("x-content-type-options"), response.headers.get("x-robots-tag")]).toEqual([
    "nosniff",
    "noindex",
  ]);
  expect(files.reads).toEqual([]);
});

it("asks the database nothing for a good address, not even who it is, however many pieces it is asked for", async () => {
  const post = await clip();
  for (const who of ["viewer", null])
    for (const file of ["240.mp4", "poster.jpg"])
      for (const range of ["bytes=0-1", "bytes=2-", null]) {
        const answer = await visit(made(post, who, 0, file), who, { url: nowhere, headers: range ? { range } : {} });
        expect(answer.status).toBe(range ? 206 : 200);
        expect(answer.headers.get("cache-control")).toMatch(/^private, max-age=(?:29\d|300), must-revalidate$/);
      }
  // It is kept only until the address ends.
  const last = await visit(made(post, "viewer", 4 * 60_000), "viewer", { url: nowhere });
  expect(Number(/max-age=(\d+)/.exec(last.headers.get("cache-control")!)![1])).toBeLessThanOrEqual(60);
});

it("asks about one that is a second too old, changed, somebody else's or not signed, and still serves who may see the clip", async () => {
  const post = await clip(),
    mine = made(post, "viewer");
  for (const [path, who] of [
    [made(post, "viewer", TOO_OLD), "viewer"],
    [mine.replace(/.$/, last => (last === "A" ? "B" : "A")), "viewer"],
    [mine, "tim"],
    [mine, null],
    [made(post, null), "viewer"],
    [`/media/fan/${post}/1/240.mp4`, null],
  ] as const) {
    expect(await asks(path, who), path).toBeTrue();
    // So a video that goes on past its five minutes plays on by itself.
    const answer = await visit(path, who, { headers: { range: "bytes=4-6" } });
    expect([answer.status, await answer.text(), answer.headers.get("cache-control")]).toEqual([206, "456", five]);
  }
});

it("lets no cache share a file, whatever it answers", async () => {
  const post = await clip(),
    waiting = await clip("waiting"),
    tag = (await files.head(`fan/${post}/1/mp4/original/240.mp4`))!.etag;
  for (const [path, who] of [
    [made(post, "viewer"), "viewer"],
    [made(post, "viewer", TOO_OLD), "viewer"],
    [made(waiting, "creator", TOO_OLD), "creator"],
  ] as const)
    for (const method of ["GET", "HEAD"])
      for (const [headers, status] of [
        [{}, 200],
        [{ range: "bytes=1-3" }, 206],
        [{ range: "bytes=10-" }, 416],
        [{ "if-none-match": tag }, path.includes(post) ? 304 : 200],
      ] as const) {
        const answer = await visit(path, who, { method, headers });
        expect(answer.status).toBe(status);
        expect(answer.headers.get("cache-control")).toStartWith("private, ");
        expect(answer.headers.get("x-robots-tag")).toBe("noindex");
        expect([
          answer.headers.get("vary"),
          answer.headers.get("x-content-type-options"),
          answer.headers.get("set-cookie"),
        ]).toEqual(["Cookie", "nosniff", null]);
        if (method === "HEAD") expect(answer.body).toBeNull();
      }
});

it("answers 404 for a clip that is hidden, for each reason, once its address is over, and again shows it when the reason goes", async () => {
  const post = await clip(),
    game = { where: { id: "game" } },
    creator = { where: { id: "creator" } },
    now = new Date(),
    blocked = { userId: "maker", otherId: "creator", kind: "block" as const };
  const ways: [string, () => Promise<unknown>, () => Promise<unknown>][] = [
    [
      "its game is off",
      () => db.game.update({ ...game, data: { state: "taken_off", livePullId: null } }),
      () => db.game.update({ ...game, data: { state: "live", livePullId: "pull" } }),
    ],
    [
      "its maker takes no clips",
      () => db.fanClipsOff.create({ data: { gameId: "game", at: now } }),
      () => db.fanClipsOff.deleteMany(),
    ],
    [
      "its creator is on hold",
      () =>
        db.accountHold.create({
          data: { userId: "creator", kind: "for_good", reason: "other", fromAt: now, madeById: "maker" },
        }),
      () => db.accountHold.deleteMany(),
    ],
    [
      "its creator is closing the account",
      () => db.user.update({ ...creator, data: { status: "pending_deletion" } }),
      () => db.user.update({ ...creator, data: { status: "active" } }),
    ],
    [
      "its maker blocked its creator",
      () => db.personLimit.create({ data: { ...blocked, madeAt: now } }),
      () => db.personLimit.deleteMany(),
    ],
    [
      "its creator blocked its maker",
      () => db.personLimit.create({ data: { ...blocked, userId: "creator", otherId: "maker", madeAt: now } }),
      () => db.personLimit.deleteMany(),
    ],
    [
      "its creator blocked who looks",
      () => db.personLimit.create({ data: { ...blocked, userId: "creator", otherId: "viewer", madeAt: now } }),
      () => db.personLimit.deleteMany(),
    ],
    [
      "who looks is too young for its game",
      async () => {
        await db.game.update({ ...game, data: { ageRating: "age_16" } });
        await db.user.update({ where: { id: "viewer" }, data: { adultOn: null } });
      },
      async () => {
        await db.game.update({ ...game, data: { ageRating: "age_3" } });
        await db.user.update({ where: { id: "viewer" }, data: { adultOn: new Date("2020-01-01") } });
      },
    ],
    [
      "its sizes are made again",
      () => db.fanClip.update({ where: { postId: post }, data: { encodedAt: null } }),
      () => db.fanClip.update({ where: { postId: post }, data: { encodedAt: now } }),
    ],
    ["somebody said it could harm a child", () => report(post, "tim"), () => db.creatorReport.deleteMany()],
  ];
  const old = made(post, "viewer", TOO_OLD);
  for (const [why, hide, show] of ways) {
    const before = made(post, "viewer");
    await hide();
    expect((await visit(before, "viewer")).status, why).toBe(200);
    expect(keeps(await visit(old, "viewer")), why).toEqual(gone);
    await show();
    expect(keeps(await visit(old, "viewer")), why).toEqual([200, five]);
  }
});

it("answers 404 to everybody but its creator in every state that isn't shown, and tells them to keep nothing", async () => {
  for (const state of [
    "draft",
    "making",
    "waiting",
    "failed",
    "sent_back",
    "taken_down",
    "locked",
    "deleted",
  ] as const) {
    const post = await clip(state),
      answer = async (who: string | null) => keeps(await visit(made(post, who, TOO_OLD), who));
    for (const who of ["viewer", "tim", null]) expect(await answer(who), state).toEqual(gone);
    expect(await answer("creator"), state).toEqual(["locked", "deleted"].includes(state) ? gone : [200, nothing]);
  }
  const post = await clip();
  await moveClip(db, post, "taken_down");
  expect(keeps(await visit(made(post, "viewer", TOO_OLD), "viewer"))).toEqual(gone);
});

it("shows staff with reports a clip that somebody reported, keeps it nowhere, and shows nobody else on staff one", async () => {
  const post = await clip("taken_down"),
    locked = await clip("locked");
  expect(keeps(await atWork("checker", post))).toEqual(gone);
  for (const one of [post, locked]) await report(one, "tim", { reason: "other" });
  expect(keeps(await atWork("checker", post))).toEqual([200, nothing]);
  expect(keeps(await atWork("help", post))).toEqual(gone);
  for (const job of ["checker", "lead", "owner"] as const) expect(keeps(await atWork(job, locked)), job).toEqual(gone);
});

it("never answers with the file as it came, what our AI looks at, or another clip's number", async () => {
  const post = await clip("waiting"),
    old = made(post, "creator", TOO_OLD),
    good = made(post, "creator");
  files.reads.length = 0;
  for (const path of [old, good])
    for (const file of ["original.mp4", "facts.json", "001.jpg", "look", "original"])
      expect(keeps(await visit(path.replace("240.mp4", file), "creator")), file).toEqual(gone);
  for (const round of ["2", "0", "01", "1.0"])
    expect(keeps(await visit(old.replace("/1/", `/${round}/`), "creator")), round).toEqual(gone);
  expect(files.reads).toEqual([]);
});

it("isn't there at all in production while fan clips are shut, for a good address either", async () => {
  const post = await clip();
  files.reads.length = 0;
  expect(keeps(await atWork("owner", post, { production: true, path: made(post, null) }))).toEqual(gone);
  expect(files.reads).toEqual([]);
});

it("hides a clip for a harm report until a person has answered, once for each post, and never for somebody whose last one was wrong", async () => {
  const seen = async (post: string) => {
    let answer: boolean | undefined;
    await databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        answer = (await seenPosts({ auth }, null, [post, "c".repeat(24)])).has(post);
        return new Response();
      },
    });
    return answer;
  };
  const answered = (closedAs: string, minutes = 0) => ({ closedAs, closedAt: new Date(Date.now() + minutes * 60_000) });
  const [one, two, three] = [await clip(), await clip(), await clip()];
  await report(one, "viewer", { reason: "other" });
  expect(await seen(one)).toBeTrue();
  const first = await report(one, "tim");
  expect(await seen(one)).toBeFalse();
  await db.creatorReport.update({ where: { id: first.id }, data: answered("left_up") });
  expect(await seen(one)).toBeTrue();
  // Another person's, on the same post: that had its answer.
  await report(one, "maker");
  expect(await seen(one)).toBeTrue();
  // Tim's last one was wrong, so the next hides nothing, until one is found right.
  await report(two, "tim");
  expect(await seen(two)).toBeTrue();
  await report(three, "tim", answered("taken_down", 1));
  expect(await seen(two)).toBeFalse();
});
