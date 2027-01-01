import { expect, it, mock } from "bun:test";
import { sharedAnswer, type AnswerStore } from "../../../src/lib/server/shared-answer.ts";

function memory() {
  const kept = new Map<string, Response>();
  return {
    kept,
    match: async (key: string) => kept.get(key)?.clone(),
    put: async (key: string, answer: Response) => void kept.set(key, answer),
  } as unknown as AnswerStore & { kept: Map<string, Response> };
}

const now = (task: () => Promise<void>) => void task();

it("asks once, and tells the next visitor the same", async () => {
  const store = memory(),
    read = mock(async () => ({ slug: "floor-fifty" }));
  for (let visit = 0; visit < 3; visit++)
    expect(await sharedAnswer("home", 900, read, now, store)).toEqual({ slug: "floor-fifty" });
  expect(read).toHaveBeenCalledTimes(1);
  expect([...store.kept.values()][0]!.headers.get("cache-control")).toBe("max-age=900");
});

it("asks again after an empty answer", async () => {
  const store = memory(),
    read = mock(async (): Promise<string | null> => null);
  expect(await sharedAnswer("home", 900, read, now, store)).toBeNull();
  read.mockImplementation(async () => "there");
  expect(await sharedAnswer("home", 900, read, now, store)).toBe("there");
});

it("asks again when what was kept can't be read", async () => {
  const store = memory();
  store.kept.set("https://shared.ruken.internal/home", new Response("half an ans"));
  expect(await sharedAnswer("home", 900, async () => "there", now, store)).toBe("there");
});

it("still answers with no store, or with one that fails", async () => {
  const broken = { match: () => Promise.reject(new Error("no")), put: () => Promise.reject(new Error("no")) };
  expect(await sharedAnswer("home", 900, async () => 1, now, undefined)).toBe(1);
  expect(await sharedAnswer("home", 900, async () => 1, now, broken as never)).toBe(1);
});

it("keeps an answer that came too late for one visitor for the next", async () => {
  const store = memory(),
    tasks: Promise<void>[] = [];
  let wake!: (answer: string) => void;
  const asleep = new Promise<string>(done => (wake = done));
  const read = mock(async (late: (answer: Promise<string>) => void): Promise<string | null> => {
    late(asleep);
    return null;
  });
  const background = (task: () => Promise<void>) => void tasks.push(task());
  expect(await sharedAnswer("home", 900, read, background, store)).toBeNull();
  wake("there");
  await Promise.all(tasks);
  expect(await sharedAnswer("home", 900, read, background, store)).toBe("there");
  expect(read).toHaveBeenCalledTimes(1);
});
