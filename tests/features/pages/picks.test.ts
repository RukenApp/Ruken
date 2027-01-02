import { expect, it } from "bun:test";
import type { ShownGame } from "../../../src/features/feed/feed.ts";
import { HOME_WAIT_MS, homePick, picks, type HomePickDeps } from "../../../src/features/pages/home/picks.ts";
import { TestClock } from "../../support/test-clock.ts";

const wide = { poster: "/media/poster.jpg", files: [{ size: 360, url: "/media/360.mp4" }] };
const game = (slug: string): ShownGame => ({
  id: slug,
  key: slug,
  slug,
  name: "Game " + slug,
  oneLine: "About " + slug + ".",
  upright: null,
  wide,
  maker: { handle: "owl", name: "Night Owl", photo: null, listed: true, following: false, mine: false },
});

/** Home's reads, answering only for the games named in `out`. */
function deps(out: string[], extra: Partial<HomePickDeps> = {}) {
  const asked: string[][] = [],
    lines: string[] = [];
  return {
    asked,
    lines,
    deps: {
      clock: new TestClock("2026-12-24T18:00:00Z"),
      picks: [
        { from: "2026-12-22", slug: "first" },
        { from: "2026-12-24", slug: "second" },
        { from: "2026-12-26", slug: "third" },
      ],
      shown: async slugs => {
        asked.push([...slugs]);
        return slugs.filter(slug => out.includes(slug)).map(game);
      },
      glanceOf: async () => ({ controls: ["gamepad", "touch"], pictures: [{ src: "/media/a.jpg", alt: "A jump" }] }),
      log: line => lines.push(line),
      ...extra,
    } satisfies HomePickDeps,
  };
}
const all = ["first", "second", "third"];

it("keeps the picks in order, one for a day", () => {
  const days = picks.map(({ from }) => from);
  for (const day of days) expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(days).toEqual([...new Set(days)].sort());
});

it("picks the last row whose day has come in Ruken's own time zone, and says today only on that day", async () => {
  for (const [at, slug, today] of [
    ["2026-12-22T06:00:00Z", "first", true],
    ["2026-12-24T05:59:00Z", "first", false],
    ["2026-12-24T06:00:00Z", "second", true],
    ["2026-12-25T06:00:00Z", "second", false],
    ["2027-03-01T12:00:00Z", "third", false],
  ] as const)
    expect(await homePick(deps(all, { clock: new TestClock(at) }).deps), at).toMatchObject({ slug, today });
  expect(await homePick(deps(all, { clock: new TestClock("2026-12-22T05:59:00Z") }).deps)).toBeNull();
});

it("gives Home the game's name, line, maker, wide clip, what it plays with and its pictures", async () => {
  expect(await homePick(deps(all).deps)).toEqual({
    slug: "second",
    name: "Game second",
    line: "About second.",
    maker: "Night Owl",
    makerAt: "@owl",
    clip: wide,
    today: true,
    controls: ["gamepad", "touch"],
    stills: [{ src: "/media/a.jpg", alt: "A jump" }],
  });
  expect(await homePick(deps(all, { glanceOf: async () => null }).deps)).toMatchObject({
    slug: "second",
    controls: [],
    stills: [],
  });
});

it("goes back a row when a game can't be shown, up to five, and that one was not picked today", async () => {
  expect(await homePick(deps(["first"]).deps)).toMatchObject({ slug: "first", today: false });
  const rows = Array.from("abcdefg", (slug, i) => ({ from: "2026-12-1" + i, slug }));
  const five = deps(["b"], { picks: rows });
  expect(await homePick(five.deps)).toMatchObject({ slug: "b" });
  expect(five.asked).toEqual([["g", "f", "e", "d", "c", "b"]]);
  expect(await homePick(deps(["a"], { picks: rows }).deps)).toBeNull();
});

it("shows no game, and writes nothing, when none can be shown", async () => {
  const none = deps([]);
  expect(await homePick(none.deps)).toBeNull();
  expect(none.lines).toEqual([]);
});

it("shows no game and writes one line when either read fails", async () => {
  const fail = async () => {
    throw new Error("the database is down");
  };
  for (const extra of [{ shown: fail }, { glanceOf: fail }]) {
    const failed = deps(all, extra);
    expect(await homePick(failed.deps)).toBeNull();
    expect(failed.lines).toEqual([expect.stringMatching(/^home-games: /)]);
    expect(failed.lines[0]).not.toContain("database");
  }
});

it("stops waiting after 800 ms, and never leaves a timer behind", async () => {
  let run!: () => void;
  const waits: number[] = [],
    cleared: unknown[] = [];
  const timer = {
    setTimeout: (then: () => void, ms: number) => {
      run = then;
      waits.push(ms);
      return "timer";
    },
    clearTimeout: (id: unknown) => {
      cleared.push(id);
    },
  };
  const slow = deps(all, { timer, shown: () => new Promise(() => {}) });
  const answer = homePick(slow.deps);
  run();
  expect(await answer).toBeNull();
  expect(waits).toEqual([HOME_WAIT_MS]);
  expect(HOME_WAIT_MS).toBe(800);
  expect(slow.lines).toEqual([expect.stringMatching(/^home-games: /)]);
  expect(await homePick(deps(all, { timer }).deps)).not.toBeNull();
  expect(cleared).toEqual(["timer", "timer"]);
});

it("hands on a game that came too late, and writes a line only when that read fails too", async () => {
  const timer = { setTimeout: (then: () => void) => void then(), clearTimeout: () => {} };
  for (const fails of [false, true]) {
    let late: (() => ReturnType<typeof homePick>) | undefined;
    const slow = deps(all, {
      timer,
      shown: async slugs => {
        await Bun.sleep(1);
        if (fails) throw new Error("the database is down");
        return slugs.map(game);
      },
      late: again => (late = again),
    });
    expect(await homePick(slow.deps)).toBeNull();
    expect(slow.lines).toEqual([]);
    expect((await late!())?.slug).toBe(fails ? undefined : "second");
    expect(slow.lines).toHaveLength(fails ? 1 : 0);
  }
});

it("says where the maker's page is only when anyone can open it", async () => {
  const from = (listed: boolean) => async () => [{ ...game("second"), maker: { ...game("second").maker!, listed } }];
  expect(await homePick(deps(all, { shown: from(true) }).deps)).toMatchObject({ maker: "Night Owl", makerAt: "@owl" });
  expect(await homePick(deps(all, { shown: from(false) }).deps)).toMatchObject({ maker: "Night Owl", makerAt: null });
});
