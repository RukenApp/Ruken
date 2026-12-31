import { expect, it } from "bun:test";
import { run } from "../../packages/ruken/cli.js";
import pkg from "../../packages/ruken/package.json" with { type: "json" };

/** Types a command line against a stand-in Ruken, and gives back what a person or a script would read. */
async function type(
  line: string[],
  answer: (path: string) => { status?: number; body: unknown } = () => ({ body: {} }),
) {
  const out: string[] = [],
    err: string[] = [];
  const code = await run(line, {
    env: { RUKEN_KEY: "rk_test", RUKEN_URL: "https://ruken.example" },
    fetch: (async (url: string) => {
      const { status = 200, body } = answer(new URL(url).pathname);
      return Response.json(body, { status });
    }) as unknown as typeof fetch,
    out: (text: string) => out.push(text),
    err: (text: string) => err.push(text),
    raw: () => {},
    interactive: false,
    sleep: async () => {},
    readFile: async () => new Uint8Array(),
    sizeOf: async () => 0,
    prompt: async () => "",
  });
  return { code, out, err };
}

it("says its version, however that is asked", async () => {
  for (const asked of ["--version", "-v", "version"])
    expect(await type([asked])).toEqual({ code: 0, out: [pkg.version], err: [] });
});

it("says which command was probably meant, and only when one is close", async () => {
  const said = async (word: string) => (await type([word])).err.join("\n");
  expect(await said("gmaes")).toContain('Did you mean "games"?');
  expect(await said("sign-inn")).toContain('Did you mean "sign-in"?');
  expect(await said("numbrs")).toContain('Did you mean "numbers"?');
  expect(await said("bake")).not.toContain("Did you mean");
  expect((await type(["help", "gmaes"])).err.join()).toContain('Did you mean "games"?');
});

it("answers a script in JSON: what Ruken answered, and what a person would have read", async () => {
  const body = { state: "empty", message: "Nobody has played yet." };
  const { code, out, err } = await type(["numbers", "moon-run", "--json"], () => ({ body }));
  expect([code, err, out.length]).toEqual([0, [], 1]);
  expect(JSON.parse(out[0]!)).toEqual({ ok: true, data: body, said: ["Nobody has played yet."] });
});

it("answers a problem in JSON too, on the same stream, and still fails", async () => {
  const { code, out, err } = await type(["numbers", "moon-run", "--json"], () => ({
    status: 404,
    body: { problem: "You have no game with that address." },
  }));
  expect([code, err, out.length]).toEqual([1, ["You have no game with that address."], 1]);
  expect(JSON.parse(out[0]!)).toEqual({ ok: false, problem: "You have no game with that address." });
  expect(JSON.parse((await type(["gmaes", "--json"])).out[0]!)).toMatchObject({ ok: false });
});

it("never puts what signing in was answered into the JSON", async () => {
  const { out } = await type(["sign-in", "--json"], () => ({ status: 500, body: { key: "rk_secret" } }));
  expect(out.join()).not.toContain("rk_secret");
});
