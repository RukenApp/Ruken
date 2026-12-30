import { expect, it } from "bun:test";
import { createHmac, generateKeyPairSync, verify } from "node:crypto";
import { githubOf } from "../../../src/features/gamefiles/github.ts";
import { openState, sealState } from "../../../src/features/gamefiles/github-connect.ts";
import { GET as start } from "../../../src/routes/make/github/+server.ts";
import { GET as finish } from "../../../src/routes/make/github/callback/+server.ts";
import { TestClock } from "../../support/test-clock.ts";

const auth = { production: true, secret: "synthetic", baseURL: "https://example.test" };
const clock = new TestClock("2026-12-18T00:00:00Z");
const now = clock.epochMs();
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const github = {
  appId: "test",
  clientId: "client",
  appSlug: "sample",
  clientSecret: "synthetic",
  privateKey: privateKey.export({ format: "pem", type: "pkcs1" }).toString(),
};

it("binds the account, timestamp and optional game to a distinct HMAC domain for one hour", () => {
  const state = sealState("user", now, auth.secret, "my-game");
  expect(openState(state, ["user"], now + 3_600_000, auth.secret)).toEqual({ userId: "user", game: "my-game" });
  for (const time of [now - 1, now + 3_600_001]) expect(openState(state, ["user"], time, auth.secret)).toBeUndefined();
  expect(openState(state, ["other"], now, auth.secret)).toBeUndefined();
  expect(openState(state, ["user"], now, "wrong")).toBeUndefined();
  const payload = state.split(".")[0]!;
  const otherMac = createHmac("sha256", auth.secret).update(payload).digest("base64url");
  for (const value of [null, "", state + ".x", "x" + state, state.slice(1), payload + "." + otherMac])
    expect(openState(value, ["user"], now, auth.secret)).toBeUndefined();
  for (const game of [null, "../other", "github"])
    expect(openState(sealState("user", now, auth.secret, game), ["user"], now, auth.secret)).toEqual({
      userId: "user",
      game: null,
    });
});

it("requires sign-in on both redirects and never forwards callback credentials to sign-in", async () => {
  for (const route of [start, finish]) {
    const url = new URL("/make/github" + (route === start ? "?game=mine" : "/callback?code=private"), auth.baseURL);
    await expect(route({ url, locals: { viewer: null } } as never)).rejects.toMatchObject({
      status: 303,
      location: "/sign-in?next=" + encodeURIComponent(route === start ? "/make/github?game=mine" : "/make/github"),
    });
  }
});

it("exchanges a code as the person and follows repository pagination on the API origin only", async () => {
  const calls: string[] = [];
  const client = await githubOf({ auth, github }, clock, async (url, init) => {
    const u = new URL(String(url));
    calls.push(u.pathname);
    if (u.pathname === "/login/oauth/access_token") {
      expect(JSON.parse(String(init?.body))).toEqual({ client_id: "client", client_secret: "synthetic", code: "test" });
      return Response.json({ access_token: "person" });
    }
    expect(u.origin).toBe("https://api.github.com");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer person");
    if (u.pathname === "/user/installations")
      return Response.json({ installations: [{ id: 42, account: { login: "sample" } }] });
    const page = u.searchParams.get("page");
    return Response.json(
      { repositories: [{ full_name: "sample/repo" + page, default_branch: "trunk" }] },
      page === "1" ? { headers: { link: '<https://other.test/>; rel="next"' } } : {},
    );
  });
  expect(await client.connectionOf("test")).toEqual([
    {
      installationId: 42n,
      accountLogin: "sample",
      repositories: [
        { fullName: "sample/repo1", defaultBranch: "trunk" },
        { fullName: "sample/repo2", defaultBranch: "trunk" },
      ],
    },
  ]);
  expect(calls).toHaveLength(4);
});

it("uses a signed app JWT, read-only repository token and a credential-free tarball redirect", async () => {
  const sha = "a".repeat(40),
    at = "2026-12-20T10:00:00Z";
  const client = await githubOf({ auth, github }, clock, async (url, init) => {
    const { pathname, hostname } = new URL(String(url));
    const bearer = new Headers(init?.headers).get("authorization");
    if (hostname === "codeload.github.com") {
      expect(bearer).toBeNull();
      return new Response("archive");
    }
    if (pathname.endsWith("/installation") || pathname.endsWith("/access_tokens")) {
      const [head, body, signature] = bearer!.slice(7).split(".");
      expect(
        verify("RSA-SHA256", Buffer.from(head + "." + body), publicKey, Buffer.from(signature!, "base64url")),
      ).toBe(true);
      expect(JSON.parse(Buffer.from(body!, "base64url").toString())).toEqual({
        iss: "test",
        iat: now / 1000 - 60,
        exp: now / 1000 + 540,
      });
      if (pathname.endsWith("/installation")) return Response.json({ id: 1 });
      expect(JSON.parse(String(init?.body))).toEqual({ repositories: ["game"], permissions: { contents: "read" } });
      return Response.json({ token: "read-only" });
    }
    expect(bearer).toBe("Bearer read-only");
    if (pathname.endsWith("/branches")) return Response.json([{ name: "main" }]);
    if (pathname.endsWith("/commits"))
      return Response.json([{ sha, commit: { message: "Faster loading\n\nThe rest", committer: { date: at } } }]);
    expect(pathname).toEndWith("/tarball/" + sha);
    return Response.redirect("https://codeload.github.com/files");
  });
  expect(await client.commitOf("maker/game", null, 1n)).toEqual({ sha, title: "Faster loading", at });
  expect(await client.branchesOf("maker/game", 1n)).toEqual(["main"]);
  expect(await new Response(await client.tarball("maker/game", sha, 1n)).text()).toBe("archive");
  await expect(client.commitOf("maker/game", null, 2n)).rejects.toMatchObject({ status: 403 });
});

it("never leaks a transport error or falls through to a real call in previews", async () => {
  let requests = 0;
  const send = async () => {
    requests++;
    throw new Error("sensitive response");
  };
  const preview = await githubOf({ auth: { ...auth, production: false }, github }, clock, send);
  expect((await preview.connectionOf("preview"))[0]?.repositories).toHaveLength(3);
  expect(requests).toBe(0);
  const client = await githubOf({ auth, github }, clock, send);
  await expect(client.connectionOf("test")).rejects.toMatchObject({
    message: "GitHub isn't answering right now. Try again in a minute.",
  });
  expect(requests).toBe(1);
});

it("stops at an empty page and caps installations and repositories across accounts", async () => {
  const pages: string[] = [];
  const next = { headers: { link: '<https://api.github.com/>; rel="next"' } };
  const client = await githubOf({ auth, github }, clock, async url => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === "/login/oauth/access_token") return Response.json({ access_token: "person" });
    if (pages.length > 6) throw new Error("Unexpected extra page");
    const page = Number(searchParams.get("page"));
    const id = pathname.split("/")[3];
    pages.push((id ?? "installations") + "/" + page);
    if (!id)
      return Response.json(
        { installations: Array.from({ length: 100 }, (_, i) => ({ id: i + 1, account: { login: "maker" + i } })) },
        next,
      );
    const count = id === "1" ? (page === 1 ? 25 : 0) : 100;
    return Response.json(
      {
        repositories: Array.from({ length: count }, (_, i) => ({
          full_name: "maker" + id + "/game" + page + "-" + i,
          default_branch: "main",
        })),
      },
      next,
    );
  });
  const accounts = await client.connectionOf("test");
  expect(accounts).toHaveLength(100);
  expect(accounts.map(account => account.repositories.length).slice(0, 3)).toEqual([25, 275, 0]);
  expect(pages).toEqual(["installations/1", "1/1", "1/2", "2/1", "2/2", "2/3"]);
});

it("keeps slash-separated branch segments and rejects empty or relative segments before a request", async () => {
  const calls: string[] = [];
  const client = await githubOf({ auth, github }, clock, async url => {
    calls.push(url);
    if (url.endsWith("/installation")) return Response.json({ id: 1 });
    if (url.endsWith("/access_tokens")) return Response.json({ token: "read-only" });
    return Response.json([
      { sha: "a".repeat(40), commit: { message: "", committer: { date: "2026-12-20T10:00:00Z" } } },
    ]);
  });
  for (const branch of ["", ".", "..", "/v1", "release/", "release//v1", "release/./v1", "release/../v1"])
    await expect(client.commitOf("maker/game", branch)).rejects.toMatchObject({ status: 400 });
  expect(calls).toHaveLength(0);
  // A commit nobody wrote anything about has no title.
  expect((await client.commitOf("maker/game", "release/v1")).title).toBeNull();
  expect(calls.at(-1)).toEndWith("/commits?per_page=1&sha=release%2Fv1");
  await client.commitOf("maker/game", "release/v1#2");
  expect(calls.at(-1)).toEndWith("&sha=release%2Fv1%232");
});
