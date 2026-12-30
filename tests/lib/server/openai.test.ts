import { describe, expect, it } from "bun:test";
import { mostOf } from "../../../src/lib/server/ai-cost.ts";
import type { Look } from "../../../src/lib/server/looker.ts";
import { createOpenAiLooker } from "../../../src/lib/server/openai.ts";

// Every reply is made up, in the shape OpenAI's reference gives. Each test passes its own `fetch`, so nothing goes over the network.
const words: Look = {
  rules: "Judge it.",
  wrote: "Great game",
  around: { game: "Orbit", ages: "7 and up" },
  pictures: [],
  questions: [
    { name: "child", ask: "Is it about a child?" },
    { name: "scam", ask: "Is it a scam?" },
  ],
};
const png = { bytes: new Uint8Array([1, 2, 3]), contentType: "image/png" };
const picture: Look = { ...words, wrote: "", around: {}, pictures: [png] };
const clip: Look = { ...words, pictures: Array.from({ length: 30 }, () => png), stills: true };

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const answered = (answers: unknown, usage: unknown = { input_tokens: 42 }) =>
  json(200, { model: "gpt-6-luna", answers, usage });
const failed = (status: number, error: Record<string, unknown> = {}) =>
  json(status, { error: { message: "SECRET-WORDS", type: null, param: null, code: null, ...error } });

function openAi(reply: () => Response | Promise<Response>) {
  const sent: { url: string; init: RequestInit }[] = [],
    waits: number[] = [];
  let ring = () => {};
  const looker = createOpenAiLooker({
    key: "made-up-key",
    fetch: async (url, init) => {
      sent.push({ url, init });
      return reply();
    },
    clock: {
      setTimeout: (run, ms) => {
        waits.push(ms);
        ring = run;
        return ms;
      },
      clearTimeout: () => {},
    },
  });
  if (looker.name !== "vendor") throw new Error("This isn't the one that calls OpenAI");
  return {
    looker,
    sent,
    waits,
    timeUp: () => ring(),
    body: () => JSON.parse(sent[0]!.init.body as string) as Record<string, unknown>,
  };
}

describe("a look", () => {
  it("sends the rules, the words as data and the questions, and nothing else", async () => {
    const { looker, sent, body } = openAi(() => answered([]));
    await looker.look(words);
    expect(sent.map(({ url, init }) => [url, init.method, init.redirect])).toEqual([
      ["https://api.openai.com/v1/decisions", "POST", "manual"],
    ]);
    expect(sent[0]!.init.headers).toEqual({
      Authorization: "Bearer made-up-key",
      "Content-Type": "application/json",
      "User-Agent": "ruken",
    });
    expect(body()).toEqual({
      model: "gpt-6-luna",
      input: [
        { role: "developer", content: "Judge it." },
        {
          role: "user",
          content: [{ type: "input_json", data: { wrote: "Great game", around: { game: "Orbit", ages: "7 and up" } } }],
        },
      ],
      questions: [
        { type: "predicate", name: "child", instructions: "Is it about a child?" },
        { type: "predicate", name: "scam", instructions: "Is it a scam?" },
      ],
      prompt_cache_options: { mode: "explicit" },
    });
  });

  it("sends a picture itself and never an address, at high detail, and a clip's stills in order, at low", async () => {
    const image = { type: "input_image", image_url: "data:image/png;base64,AQID", detail: "high" };
    const one = openAi(() => answered([]));
    await one.looker.look(picture);
    expect(one.body().input).toEqual([
      { role: "developer", content: "Judge it." },
      { role: "user", content: [{ type: "input_json", data: { wrote: "", around: {} } }, image] },
    ]);
    const two = openAi(() => answered([]));
    const both = { ...picture, pictures: [png, { bytes: new Uint8Array([4]), contentType: "image/jpeg" }] };
    const sentOf = ({ body }: typeof two) => (body().input as { content: unknown[] }[])[1]!.content.slice(1);
    await two.looker.look(both);
    expect(sentOf(two)).toEqual([image, { ...image, image_url: "data:image/jpeg;base64,BA==" }]);
    const stills = openAi(() => answered([]));
    await stills.looker.look({ ...both, stills: true });
    expect(sentOf(stills)).toEqual([
      { ...image, detail: "low" },
      { ...image, detail: "low", image_url: "data:image/jpeg;base64,BA==" },
    ]);
  });

  it("reads each answer by its name, rounded down, and what it cost, rounded up", async () => {
    const { looker } = openAi(() =>
      answered([
        { type: "predicate", name: "scam", probability: 0.949 },
        { type: "predicate", name: "child", probability: 0.5 },
      ]),
    );
    expect(await looker.look(words)).toEqual({ got: "answers", answers: { child: 50, scam: 94 }, costMicros: 5 });
    // Over 272,000 tokens the whole call costs twice as much.
    for (const [input_tokens, costMicros] of [
      [272_000, 27_200],
      [272_001, 54_401],
    ])
      expect(await openAi(() => answered([], { input_tokens })).looker.look(words)).toMatchObject({ costMicros });
  });

  it.each([
    ["a refused question", { type: "refusal", name: "child" }, "refused"],
    ["no answer to it", { type: "predicate", name: "other", probability: 0.1 }, "unread"],
    ["a number over 1", { type: "predicate", name: "child", probability: 1.2 }, "unread"],
    ["a number under 0", { type: "predicate", name: "child", probability: -0.1 }, "unread"],
    ["a number as text", { type: "predicate", name: "child", probability: "0.1" }, "unread"],
    ["another kind of answer", { type: "score", name: "child", score: 0.1, probability: 0.1 }, "unread"],
    ["nothing", null, "unread"],
  ])("never reads %s as a low number, and keeps the other answer", async (_, answer, child) => {
    const { looker } = openAi(() => answered([answer, { type: "predicate", name: "scam", probability: 0.02 }]));
    expect(await looker.look(words)).toMatchObject({ got: "answers", answers: { child, scam: 2 } });
  });

  it.each([
    ["too fast", 429, { code: "rate_limit_exceeded" }, "later", "nothing"],
    ["speeding up too fast", 429, { code: "slow_down", type: "rate_limit_error" }, "later", "nothing"],
    ["a 429 that doesn't say", 429, {}, "later", "nothing"],
    ["no credit", 429, { code: "credit_balance_exhausted", type: "insufficient_quota" }, "money", "nothing"],
    ["the project's limit", 429, { code: "project_spend_limit_exceeded" }, "money", "nothing"],
    ["the key's limit", 429, { code: "api_key_spend_limit_exceeded" }, "money", "nothing"],
    ["the account's limit", 429, { code: "organization_spend_limit_exceeded" }, "money", "nothing"],
    ["the limit OpenAI set", 429, { code: "organization_usage_limit_exceeded" }, "money", "nothing"],
    ["money, by its type alone", 429, { type: "insufficient_quota" }, "money", "nothing"],
    ["a bad key", 401, { code: "invalid_api_key" }, "key", "nothing"],
    ["a key that may not", 403, {}, "key", "nothing"],
    ["a model it can't use", 404, { code: "model_not_found" }, "key", "nothing"],
    ["an error of theirs", 500, { code: "server_error" }, "later", "all"],
    ["too busy", 503, { code: "server_is_overloaded" }, "later", "all"],
    ["no answer behind the door", 504, {}, "later", "all"],
    ["another address", 302, {}, "later", "all"],
    ["a refused picture", 400, { code: "image_content_policy_violation", param: "input" }, "refused", "all"],
    ["a refused call", 400, { code: "invalid_prompt" }, "refused", "all"],
    ["a picture it can't open", 400, { code: "image_parse_error" }, "unread", "all"],
    ["a picture named only by where it was", 400, { param: "input[1].content[1].image_url" }, "unread", "all"],
    ["a 400 that doesn't say", 400, {}, "unread", "all"],
    ["too much at once", 413, {}, "unread", "all"],
    ["our own mistake", 400, { code: "unknown_parameter", param: "questions[0].ask" }, "mistake", "all"],
    ["our own mistake in the words", 400, { param: "input[1].content[0]" }, "mistake", "all"],
  ] as const)("%s", async (_, status, error, got, owed) => {
    const { looker, sent } = openAi(() => failed(status, error));
    expect(await looker.look(words)).toEqual({ got, costMicros: owed === "all" ? looker.most(words) : 0 });
    expect(await looker.glance(words)).toEqual({ got });
    expect(sent).toHaveLength(2);
  });

  it.each([
    ["no reason", 400, {}, "refused"],
    ["only that it was the picture", 400, { param: "input[1].content[1].image_url" }, "refused"],
    ["a reason we don't know", 400, { code: "image_not_allowed" }, "refused"],
    ["only that it was in what we sent", 400, { param: "input" }, "refused"],
    ["only the place it was in", 400, { param: "input[1].content[1]" }, "refused"],
    ["that it can't open it", 400, { code: "image_parse_error" }, "unread"],
    ["that it isn't a picture", 400, { code: "invalid_image_format" }, "unread"],
    ["that it came broken", 400, { code: "invalid_base64_image", param: "input" }, "unread"],
    ["that its file is too large", 400, { code: "image_file_too_large" }, "unread"],
    ["that its file isn't there", 400, { code: "image_file_not_found" }, "unread"],
    ["that it is too big a call", 413, {}, "unread"],
    ["that our question is wrong", 400, { param: "questions[0].ask" }, "mistake"],
  ] as const)("reads a picture turned down with %s", async (_, status, error, got) => {
    for (const look of [picture, clip])
      expect(await openAi(() => failed(status, error)).looker.look(look)).toMatchObject({ got });
    expect(await openAi(() => failed(status, error)).looker.glance(picture)).toEqual({ got });
  });

  it("asks staff to look when the whole answer can't be read, and counts the most it could have cost", async () => {
    for (const reply of [() => new Response("<html>"), () => json(200, null), () => json(200, { answers: "no" })]) {
      const { looker } = openAi(reply);
      expect(await looker.look(words)).toEqual({ got: "unread", costMicros: looker.most(words) });
      expect(await looker.glance(words)).toEqual({ got: "unread" });
    }
    for (const usage of [undefined, {}, { input_tokens: "42" }, { input_tokens: -1 }, { input_tokens: 1.5 }]) {
      const { looker } = openAi(() => json(200, { answers: [], usage }));
      expect(await looker.look(words)).toMatchObject({ costMicros: looker.most(words) });
    }
  });

  it.each([
    ["words", words, 8_000],
    ["a picture", picture, 15_000],
    ["a clip", clip, 20_000],
  ] as const)("stops waiting for %s", async (_, look, ms) => {
    const { looker, sent, waits, timeUp } = openAi(() => new Promise(() => {}));
    const asked = looker.look(look);
    timeUp();
    expect(await asked).toEqual({ got: "later", costMicros: looker.most(look) });
    expect(waits).toEqual([ms]);
    expect(sent[0]!.init.signal!.aborted).toBe(true);
  });

  it("stops waiting for an answer that began and never ends, and tries later when there is no line", async () => {
    const stuck = openAi(() => new Response(new ReadableStream()));
    const asked = stuck.looker.look(words);
    await Promise.resolve();
    stuck.timeUp();
    expect(await asked).toMatchObject({ got: "later" });
    const { looker } = openAi(() => {
      throw new Error("SECRET-WORDS");
    });
    expect(await looker.look(words)).toEqual({ got: "later", costMicros: looker.most(words) });
    expect(await looker.glance(words)).toEqual({ got: "later" });
  });

  it("never lets out what was sent, what OpenAI said or the key", async () => {
    const said = { type: "predicate", name: "SECRET-WORDS", probability: 0.5, text: "SECRET-WORDS" };
    for (const reply of [
      () => failed(400, { param: "SECRET-WORDS" }),
      () => failed(500),
      () => answered([said]),
      () => {
        throw new Error("SECRET-WORDS");
      },
    ]) {
      const { looker } = openAi(reply),
        look = { ...words, wrote: "SECRET-WORDS" };
      expect(JSON.stringify([await looker.look(look), await looker.glance(look)])).not.toMatch(
        /SECRET-WORDS|made-up-key/,
      );
    }
  });
});

it("says the most a look can cost: a token for each byte, and 5,000 for each picture or still", () => {
  const { looker } = openAi(() => answered([])),
    least = looker.most(words);
  expect(mostOf(looker, words)).toBe(least);
  expect(looker.most({ ...words, pictures: [png] }) - least).toBe(500);
  expect(looker.most({ ...words, pictures: [png, png] }) - least).toBe(1_000);
  expect(looker.most(clip) - least).toBe(15_000);
  // A long clip passes 272,000 tokens, and all of it then costs twice as much.
  expect(looker.most({ ...clip, pictures: Array(60).fill(png) })).toBeGreaterThan(60_000);
  // Ten bytes give way to 2,010: each é is two.
  expect(looker.most({ ...words, wrote: "é".repeat(1_005) }) - least).toBe(200);
});

describe("the free checker", () => {
  const flagged = (...names: string[]) =>
    json(200, {
      results: [
        { flagged: true, categories: Object.fromEntries(names.map(name => [name, true])), category_scores: {} },
      ],
    });

  it("sends only the member's own words, or only the picture", async () => {
    const one = openAi(() => flagged()),
      two = openAi(() => flagged());
    await one.looker.glance(words);
    await two.looker.glance(picture);
    expect([one.sent[0]!.url, one.waits]).toEqual(["https://api.openai.com/v1/moderations", [8_000]]);
    expect(one.body()).toEqual({ model: "omni-moderation-latest", input: "Great game" });
    expect(two.body()).toEqual({
      model: "omni-moderation-latest",
      input: [{ type: "image_url", image_url: { url: "data:image/png;base64,AQID" } }],
    });
  });

  it("sends no clip, so a person looks", async () => {
    const { looker, sent } = openAi(() => flagged());
    expect(await looker.glance(clip)).toEqual({ got: "unread" });
    expect(sent).toEqual([]);
  });

  it.each([
    [
      ["sexual/minors", "sexual"],
      ["child", "sexual"],
    ],
    [["harassment"], ["attack"]],
    [["harassment/threatening"], ["attack"]],
    [["hate"], ["attack"]],
    [["hate/threatening"], ["attack"]],
    [["violence/graphic", "violence"], ["gore"]],
    [["violence"], []],
    [[], []],
    [["self-harm"], ["self_harm"]],
    [["self-harm/intent"], ["self_harm"]],
    [["self-harm/instructions"], []],
  ])("knows %p as %p", async (names, flags) => {
    const { looker } = openAi(() => flagged(...names));
    expect(await looker.glance(words)).toEqual({ got: "flags", flags: flags as never });
  });
});

describe("the words said in a clip", () => {
  const sound = { bytes: new Uint8Array([1, 2, 3]), ms: 30_000 },
    said = (text: unknown, usage: unknown = { type: "duration", seconds: 30 }) =>
      json(200, { text, languages: [], usage });

  it("sends the sound alone, as a file, and to no other address", async () => {
    const { looker, sent, waits } = openAi(() => said("Hello"));
    await looker.hear(sound);
    const [{ url, init }] = sent as [(typeof sent)[number]],
      form = init.body as FormData,
      file = form.get("file") as File;
    expect([url, init.method, init.redirect, waits]).toEqual([
      "https://api.openai.com/v1/audio/transcriptions",
      "POST",
      "manual",
      [10_000],
    ]);
    // The type of a form comes with its own line, so nobody else names one.
    expect(init.headers).toEqual({ Authorization: "Bearer made-up-key", "User-Agent": "ruken" });
    expect([...form.keys()].sort()).toEqual(["file", "model", "response_format"]);
    expect([
      form.get("model"),
      form.get("response_format"),
      file.name,
      file.type,
      [...new Uint8Array(await file.arrayBuffer())],
    ]).toEqual(["gpt-transcribe", "json", "sound.m4a", "audio/mp4", [1, 2, 3]]);
  });

  it("answers the words and what they cost by the second, and no words when nobody speaks", async () => {
    expect(await openAi(() => said(" Free coins! ")).looker.hear(sound)).toEqual({
      got: "words",
      words: "Free coins!",
      costMicros: 2_250,
    });
    for (const nothing of ["", " \n"])
      expect(await openAi(() => said(nothing)).looker.hear(sound)).toEqual({
        got: "words",
        words: "",
        costMicros: 2_250,
      });
  });

  it("counts the most it could have cost when the answer doesn't say, a minute at a time", async () => {
    for (const usage of [
      undefined,
      null,
      {},
      { type: "tokens", input_tokens: 4 },
      { seconds: "30" },
      { seconds: -1 },
    ]) {
      const { looker } = openAi(() => json(200, { text: "Hello", usage }));
      expect(await looker.hear(sound)).toEqual({ got: "words", words: "Hello", costMicros: 4_500 });
    }
    const { looker } = openAi(() => said(""));
    expect([1, 60_000, 60_001].map(ms => looker.most({ ...sound, ms }))).toEqual([4_500, 4_500, 9_000]);
  });

  it("never takes an answer it can't read for a clip where nobody speaks", async () => {
    for (const reply of [
      () => new Response("<html>"),
      () => json(200, null),
      () => said(null),
      () => said("a".repeat(8_001)),
    ])
      expect(await openAi(reply).looker.hear(sound)).toMatchObject({ got: "unread" });
  });

  it.each([
    ["too fast", 429, {}, "later", 0],
    ["no credit", 429, { code: "credit_balance_exhausted" }, "money", 0],
    ["a bad key", 401, {}, "key", 0],
    ["an error of theirs", 500, {}, "later", 4_500],
    ["a refusal", 400, { code: "content_policy_violation" }, "refused", 4_500],
    ["a sound it can't open", 400, { code: "invalid_value", param: "file" }, "unread", 4_500],
    ["too big a file", 413, {}, "unread", 4_500],
    ["our own mistake", 400, { param: "response_format" }, "mistake", 4_500],
  ] as const)("%s", async (_, status, error, got, costMicros) => {
    expect(await openAi(() => failed(status, error)).looker.hear(sound)).toEqual({ got, costMicros });
  });

  it("stops waiting, and tries later when there is no line", async () => {
    const stuck = openAi(() => new Promise(() => {})),
      asked = stuck.looker.hear(sound);
    stuck.timeUp();
    expect(await asked).toEqual({ got: "later", costMicros: 4_500 });
    expect(stuck.sent[0]!.init.signal!.aborted).toBe(true);
    expect(
      await openAi(() => {
        throw new Error("SECRET-WORDS");
      }).looker.hear(sound),
    ).toEqual({ got: "later", costMicros: 4_500 });
  });
});
