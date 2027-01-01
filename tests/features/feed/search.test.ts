import { describe, expect, it } from "bun:test";
import type { ListedGame } from "../../../src/features/feed/ports.ts";
import {
  createSearch,
  escapeLike,
  matchRank,
  nearMiss,
  plainWords,
  SEARCH_LONGEST,
  SEARCH_MAX,
} from "../../../src/features/feed/search.ts";

// Search from the feed's top bar finds live games and their makers by what a person types, and nothing the feed leaves out.

function game(slug: string, name: string, more: Partial<ListedGame> = {}): ListedGame {
  return {
    id: `id-${slug}`,
    publicId: `pub-${slug}`,
    slug,
    name,
    oneLine: `A line about ${slug}.`,
    makerUserId: "maker-a",
    ageRating: "age_12",
    clips: { upright: [{ id: slug, key: `clips/${slug}-up.mp4`, ladder: [240] }], wide: [] },
    liveSince: new Date("2026-11-20T00:00:00Z"),
    ...more,
  };
}

const MAKERS = new Map([
  ["maker-a", { handle: "night-owl", name: "Night Owl", photoKey: "photos/owl.png", listed: true }],
  ["maker-b", { handle: "sunny", name: "Sunny Days", photoKey: null, listed: true }],
  // A maker whose page sign-up made: no maker row, and the address finds nothing.
  ["maker-q", { handle: "quiet-quinn", name: "Quiet Quinn", photoKey: null, listed: false }],
]);

function searchOver(games: ListedGame[]) {
  const asked: string[][] = [];
  const search = createSearch({
    members: async () => [],
    liveGames: () => Promise.resolve(games),
    makersOf: ids => {
      asked.push([...ids]);
      return Promise.resolve(new Map([...MAKERS].filter(([id]) => ids.includes(id))));
    },
    media: key => `https://media.test/${key}`,
  });
  return { search, asked };
}

describe("plain words", () => {
  it("drops case, accents and extra spaces", () => {
    expect(plainWords("  Pokémon   CAFÉ ")).toBe("pokemon cafe");
  });
});

describe("how well words match", () => {
  it("ranks a start first, then a word's start, then anywhere, and nothing as null", () => {
    expect(matchRank("floor fifty", "floor")).toBe(0);
    expect(matchRank("floor fifty", "fif")).toBe(1);
    expect(matchRank("floor fifty", "oor")).toBe(2);
    expect(matchRank("floor fifty", "zebra")).toBeNull();
    expect(matchRank("floor fifty", "")).toBeNull();
  });
});

describe("a typing slip", () => {
  it("counts the slips in a word or two, and swapped letters as one", () => {
    expect(nearMiss("floor fifty", "flor fifty")).toBe(1);
    expect(nearMiss("floor fifty", "floro")).toBe(1);
    expect(nearMiss("floor fifty", "fiffty")).toBe(1);
    expect(nearMiss("floor fifty", "floorfifty")).toBe(0);
    expect(nearMiss("floor fifty", "flourfivty")).toBe(2);
  });
  it("needs four letters, allows a second slip from seven on, and leaves other words alone", () => {
    expect(nearMiss("floor fifty", "flr")).toBeNull();
    expect(nearMiss("floor fifty", "flaur")).toBeNull();
    expect(nearMiss("floor fifty", "zebra")).toBeNull();
    expect(nearMiss("go", "gone")).toBeNull();
  });
});

describe("search", () => {
  it("finds a game or a maker despite a slip, and only when nothing has the words as typed", async () => {
    const { search } = searchOver([game("floor", "Floor Fifty"), game("flora", "Flora"), game("moss", "Moss")]);
    expect((await search.find("flor fifty")).games.map(item => item.slug)).toEqual(["floor"]);
    expect((await search.find("flora")).games.map(item => item.slug)).toEqual(["flora"]);
    expect((await search.find("nihgt owl")).makers.map(item => item.handle)).toEqual(["night-owl"]);
    expect((await search.find("xylophone")).games).toEqual([]);
  });

  it("finds a game by its name, whatever the case or accents", async () => {
    const { search } = searchOver([game("cafe", "Café Rush"), game("other", "Other")]);
    const found = await search.find("cafe");
    expect(found.games.map(item => item.slug)).toEqual(["cafe"]);
    expect(found.games[0]).toEqual({
      slug: "cafe",
      name: "Café Rush",
      oneLine: "A line about cafe.",
      maker: "Night Owl",
      still: "https://media.test/clips/mp4/cafe-up/poster.jpg",
    });
  });

  it("shows each game with the opening frame of its upright clip", async () => {
    const upright = game("up", "Game").clips.upright;
    const wide = game("wide", "Game").clips.upright;
    const { search } = searchOver([
      game("a", "Game", { clips: { upright, wide } }),
      game("b", "Game", { clips: { upright: [], wide } }),
      game("c", "Game", { makerUserId: "maker-b", clips: { upright: [], wide: [] } }),
    ]);
    expect((await search.find("game")).games.map(item => item.still)).toEqual([
      "https://media.test/clips/mp4/up-up/poster.jpg",
      "https://media.test/clips/mp4/wide-up/poster.jpg",
    ]);
    expect((await search.find("sunny")).makers).toEqual([]);
  });

  it("puts games whose name matches before games found by their line or maker", async () => {
    const { search } = searchOver([
      game("by-line", "Zed", { oneLine: "A rocket ride." }),
      game("by-name", "Rocket League Lite"),
      game("mid-name", "Big Rocket"),
    ]);
    const found = await search.find("rocket");
    expect(found.games.map(item => item.slug)).toEqual(["by-name", "mid-name", "by-line"]);
  });

  it("finds a maker by name or address, with or without the @, with their photo's whole address", async () => {
    const { search } = searchOver([game("a", "A"), game("b", "B", { makerUserId: "maker-b" })]);
    expect((await search.find("night")).makers).toEqual([
      {
        handle: "night-owl",
        name: "Night Owl",
        photo: "https://media.test/photos/owl.png",
        following: false,
        games: 1,
      },
    ]);
    expect((await search.find("@sun")).makers).toEqual([
      { handle: "sunny", name: "Sunny Days", photo: null, following: false, games: 1 },
    ]);
  });

  it("counts a maker's games, and only the ones this viewer's age lets them find", async () => {
    const { search } = searchOver([
      game("a", "A"),
      game("b", "B"),
      game("c", "C", { ageRating: "age_16" }),
      game("d", "D", { makerUserId: "maker-b" }),
    ]);
    expect((await search.find("night", "under16")).makers.map(maker => maker.games)).toEqual([2]);
    expect((await search.find("night")).makers.map(maker => maker.games)).toEqual([3]);
  });

  it("says which makers the viewer follows, and leaves Follow off the viewer's own page", async () => {
    const games = [game("a", "Day one"), game("b", "Day two", { makerUserId: "maker-b" })];
    const asked: string[][] = [];
    const search = createSearch({
      members: async () => [],
      liveGames: async () => games,
      media: key => key,
      makersOf: async () =>
        new Map([
          ["maker-a", { ...MAKERS.get("maker-a")!, name: "Day Owl" }],
          ["maker-b", MAKERS.get("maker-b")!],
        ]),
      followed: async (_viewer, ids) => {
        asked.push(ids);
        return new Set(["maker-b"]);
      },
    });
    const makers = async (viewer: string | null) =>
      (await search.find("day", null, viewer)).makers.map(({ handle, following }) => [handle, following]);
    expect(await makers("someone")).toEqual([
      ["night-owl", false],
      ["sunny", true],
    ]);
    expect(await makers("maker-a")).toEqual([
      ["night-owl", undefined],
      ["sunny", true],
    ]);
    expect(await makers(null)).toEqual([
      ["night-owl", false],
      ["sunny", false],
    ]);
    expect(asked).toEqual([
      ["maker-a", "maker-b"],
      ["maker-a", "maker-b"],
    ]);
  });

  it("finds games by the whole word for their genre or mood, after those whose name or line has it", async () => {
    const { search } = searchOver([
      game("a", "Alpha", { kinds: ["jumping", "short_levels"] }),
      game("b", "Beta", { kinds: ["cards"] }),
      game("c", "Jumping Beans"),
    ]);
    const slugs = async (query: string) => (await search.find(query)).games.map(item => item.slug);
    expect(await slugs("Jumping")).toEqual(["c", "a"]);
    expect(await slugs("short levels")).toEqual(["a"]);
    // Part of a word would bring in games that have nothing to do with what is typed.
    expect(await slugs("umpin")).toEqual(["c"]);
    expect(await slugs("short_levels")).toEqual([]);
  });

  it("finds a maker's games by the maker's name", async () => {
    const { search } = searchOver([game("a", "Alpha"), game("b", "Beta", { makerUserId: "maker-b" })]);
    expect((await search.find("sunny")).games.map(item => item.slug)).toEqual(["b"]);
  });

  it("finds no maker row for an unlisted maker, by name or by address, and still finds their game by the name", async () => {
    const { search } = searchOver([game("q", "Quest", { makerUserId: "maker-q" })]);
    for (const query of ["quiet", "Quiet Quinn", "quiet-quinn", "@quiet-quinn"]) {
      expect((await search.find(query)).makers, query).toEqual([]);
    }
    expect((await search.find("quiet quinn")).games).toEqual([
      expect.objectContaining({ slug: "q", maker: "Quiet Quinn" }),
    ]);
    expect((await search.find("quiet-quinn")).games).toEqual([]);
  });

  it("excludes a game and its maker when the only clip is unencoded", async () => {
    const clips = { upright: [{ id: "raw", key: "clips/raw.mp4", ladder: [] }], wide: [] };
    const { search } = searchOver([game("raw", "Night Sky", { clips })]);
    expect(await search.find("night")).toEqual({ games: [], makers: [], members: [], memberState: "signed-out" });
  });

  it.each(["age_18", "eighteen"])("excludes a game rated %s and its maker", async ageRating => {
    const { search } = searchOver([
      game("adults", "Night Club", { ageRating }),
      game("sun", "Sun", { makerUserId: "maker-b" }),
    ]);
    const found = await search.find("night");
    expect(found.games).toEqual([]);
    expect(found.makers).toEqual([]);
  });

  it("finds nothing for an empty search, and asks the database nothing", async () => {
    const { search, asked } = searchOver([game("a", "A")]);
    expect(await search.find("   ")).toEqual({ games: [], makers: [], members: [], memberState: "none" });
    expect(asked).toEqual([]);
  });

  it(`shows at most ${String(SEARCH_MAX)} of each, the same order every time`, async () => {
    const many = Array.from({ length: SEARCH_MAX + 5 }, (_, index) =>
      game(`g${String(index)}`, `Game ${String(index)}`),
    );
    const { search } = searchOver(many);
    const first = await search.find("game");
    expect(first.games).toHaveLength(SEARCH_MAX);
    expect(await search.find("game")).toEqual(first);
  });

  it(`reads only the first ${String(SEARCH_LONGEST)} letters of a search`, async () => {
    const long = "a".repeat(SEARCH_LONGEST);
    const { search } = searchOver([game("long", long)]);
    expect((await search.find(`${long}zzz`)).games.map(item => item.slug)).toEqual(["long"]);
  });
});

it("a matching line beats a matching maker even when the maker starts with the query", async () => {
  const { search } = searchOver([
    game("a", "Alpha"),
    game("z", "Zulu", { makerUserId: "maker-b", oneLine: "Stay until midnight." }),
  ]);
  expect((await search.find("night")).games.map(item => item.slug)).toEqual(["z", "a"]);
});

it("limits listed maker rows and breaks equal names by handle regardless of database order", async () => {
  const ids = Array.from({ length: SEARCH_MAX + 2 }, (_, i) => String(i).padStart(2, "0"));
  const search = createSearch({
    members: async () => [],
    liveGames: async () => ids.map(id => game(id, "Game", { makerUserId: id })),
    makersOf: async keys =>
      new Map([...keys].reverse().map(handle => [handle, { handle, name: "Studio", listed: true, photoKey: null }])),
    media: key => key,
  });
  expect((await search.find("studio")).makers.map(maker => maker.handle)).toEqual(ids.slice(0, SEARCH_MAX));
});

it("hides age-restricted games and their makers before matching", async () => {
  const { search } = searchOver([
    game("older", "Game", { ageRating: "age_16" }),
    game("adult", "Game", { ageRating: "age_18", makerUserId: "maker-b" }),
  ]);
  for (const band of [null, "under16", "under18", "adult"] as const) {
    expect((await search.find("game", band)).games.map(g => g.slug)).toEqual(band === "under16" ? [] : ["older"]);
    expect((await search.find("night", band)).makers).toHaveLength(band === "under16" ? 0 : 1);
    expect((await search.find("sunny", band)).makers).toEqual([]);
  }
});

describe("member discovery", () => {
  const member = { name: "Night Sky", handle: "sky", photoKey: "sky.jpg", following: true, adult: true };
  function setup(rows: (typeof member)[] | null) {
    let reads = 0;
    const search = createSearch({
      liveGames: async () => [game("night", "Night")],
      makersOf: async () => new Map([["maker-a", MAKERS.get("maker-a")!]]),
      members: async () => {
        reads++;
        return rows;
      },
      media: key => "/" + key,
    });
    return { search, reads: () => reads };
  }

  it("orders starts before word starts, skips substrings and makers and caps the group", async () => {
    const { search } = setup([
      member,
      { ...member, name: "A Night", handle: "late" },
      { ...member, name: "At Midnight", handle: "late-night" },
      { ...member, handle: "night-owl" },
      ...Array.from({ length: 22 }, (_, i) => ({ ...member, name: "Z Night", handle: "z" + i })),
    ]);
    const { members } = await search.find("night", null, "me");
    expect(members).toHaveLength(20);
    expect(members.slice(0, 2).map(row => row.handle)).toEqual(["sky", "late"]);
    expect(members.slice(2).every(row => row.name === "Z Night")).toBe(true);
  });

  it("only a whole address finds a young person, always without a photo", async () => {
    const { search } = setup([{ ...member, adult: false }]);
    for (const q of ["night", "Night Sky", "sk", "@sk", "skÿ", "@@sky"])
      expect((await search.find(q, null, "me")).members).toEqual([]);
    for (const q of ["sky", "@Sky", "sky".padEnd(SEARCH_LONGEST) + "ignored"])
      expect((await search.find(q, null, "me")).members).toEqual([
        { handle: "sky", name: "Night Sky", photo: null, following: true },
      ]);
  });

  it("skips short and guest reads and retains public matches when limited", async () => {
    const { search, reads } = setup(null);
    expect((await search.find(" é ", null, "me")).memberState).toBe("none");
    const guest = await search.find("night");
    expect(guest.memberState).toBe("signed-out");
    expect(guest.games).toHaveLength(1);
    expect(guest.makers).toHaveLength(1);
    expect(reads()).toBe(0);
    expect(await search.find("night", null, "me")).toEqual({ ...guest, memberState: "limited" });
    expect(reads()).toBe(1);
  });

  it("escapes literal LIKE wildcards and the escape itself", () => {
    expect(escapeLike("a%_\\")).toBe("a\\%\\_\\\\");
  });
});

describe("before anything is typed", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 10, n));
  it("shows the newest games first, and the kinds they come in, most games first", async () => {
    const { search } = searchOver([
      game("old", "Old", { liveSince: day(1), kinds: ["puzzle", "cute"] }),
      game("new", "New", { liveSince: day(9), kinds: ["racing"], makerUserId: "maker-b" }),
      game("mid", "Mid", { liveSince: day(5), kinds: ["puzzle"] }),
    ]);
    const { games, kinds } = await search.browse();
    expect(games.map(({ slug, maker }) => [slug, maker])).toEqual([
      ["new", "Sunny Days"],
      ["mid", "Night Owl"],
      ["old", "Night Owl"],
    ]);
    expect(games[0]!.still).toBe("https://media.test/clips/mp4/new-up/poster.jpg");
    expect(kinds).toEqual(["Puzzle", "Cute", "Racing"]);
    // Pressing one searches for that word, and finds what it said.
    expect((await search.find("Puzzle")).games.map(({ slug }) => slug)).toEqual(["mid", "old"]);
  });

  it("offers no kinds to pick from while there is one game, and leaves out what the person may not see", async () => {
    const one = game("one", "One", { kinds: ["puzzle"] });
    const older = game("older", "Older", { kinds: ["scary"], ageRating: "age_18" });
    const { search } = searchOver([one, older]);
    expect(await search.browse()).toMatchObject({ games: [{ slug: "one" }], kinds: [] });
    expect((await searchOver([]).search.browse()).games).toEqual([]);
  });

  it("leaves out the games of makers they muted or blocked", async () => {
    const search = createSearch({
      members: async () => [],
      liveGames: async () => [
        game("a", "A"),
        game("b", "B", { makerUserId: "maker-b" }),
        game("q", "Q", { makerUserId: "maker-q" }),
      ],
      makersOf: async ids => new Map([...MAKERS].filter(([id]) => ids.includes(id))),
      discovery: async () => ({ allowed: new Set(["maker-a", "maker-b"]), muted: new Set(["maker-b"]) }),
      media: key => key,
    });
    expect((await search.browse(null, "me")).games.map(({ slug }) => slug)).toEqual(["a"]);
  });
});
