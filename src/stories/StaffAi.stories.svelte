<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { OurAi, type OurAiView, type Spot } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const at = "2026-12-16T18:00:00Z",
    onback = () => {},
    onagain = async () => {};
  const spot = (letter: string, more: Partial<Spot>): Spot => ({
    id: letter.repeat(24),
    at,
    agreed: null,
    own: null,
    would: "does",
    said: { state: "sure", verdict: "no", saw: "scam" },
    thing: {
      kind: "review",
      name: "Frog Inn",
      words: "Free coins at my site. Just send me your password.",
      changed: false,
      href: null,
    },
    ...more,
  });
  const spots: Spot[] = [
    spot("a", {
      agreed: true,
      would: "game",
      said: { state: "sure", verdict: "fine", saw: "" },
      thing: {
        kind: "game",
        name: "Box Fort",
        words: "Stack boxes before the rain comes.\nBuild a fort alone or with a friend. No ads, no timers.",
        changed: false,
        href: "/staff/games/box-fort",
      },
    }),
    spot("b", {}),
    spot("c", {
      said: { state: "fairly", verdict: "fine", saw: "" },
      thing: {
        kind: "page",
        name: "Fast Frog",
        words: "I make small games about frogs.\nMy site https://fastfrog.example/",
        changed: false,
        href: "/staff/reports/page/fastfrog",
      },
    }),
    spot("d", {
      said: { state: "unsure", verdict: "unsure", saw: "" },
      thing: {
        kind: "talk",
        name: "Rain Cats",
        words: "Tips?\nHow do I get past the well?",
        changed: true,
        href: null,
      },
    }),
    spot("e", { thing: null }),
  ];
  /** It hides no new post by itself, as in the first 28 days. */
  const quiet = { hides: "off", hid: 0, back: 0 } as const;
  const rest: NonNullable<OurAiView["rest"]> = {
    owner: true,
    asks: [],
    now: Date.parse("2026-12-22T15:00:00Z"),
    limit: 40_000,
    spent: 12_050,
    held: 0,
    state: "fine",
    stopped: [],
    looks: { on: true, shut: null, out: false, paid: 1_128, free: 6, missed: 2, agreed: 47, of: 50, ...quiet },
    checked: 60,
    disagreed: 1,
    answers: { decisions: "practice", writer: "resting" },
    pages: { answers: "working", cents: 0.04 },
    pictures: false,
  };
  const view: OurAiView = { spots, rest };
  const long = "Bartholomew Featherstonehaugh-Cholmondeley’s Extraordinarily Long Adventure";
  const with_ = (more: Partial<typeof rest>): OurAiView => ({ spots, rest: { ...rest, ...more } });
  const stopped = with_({
    stopped: ["words", "pictures", "staff", "rest_money"],
    answers: { decisions: "stopped", writer: "stopped" },
    pages: { answers: "stopped", cents: 312 },
  });
</script>

<Story asChild name="OurAi owner"><OurAi {onback} {onagain} {view} /></Story>
<Story asChild name="OurAi lead close to the limit">
  <OurAi {onback} {onagain} view={with_({ owner: false, spent: 35_000, state: "close" })} />
</Story>
<Story asChild name="OurAi limit reached">
  <OurAi
    {onback}
    {onagain}
    view={with_({ spent: 40_000, state: "reached", answers: { decisions: "resting", writer: "resting" } })}
  />
</Story>
<Story asChild name="OurAi full check used up">
  <OurAi {onback} {onagain} view={with_({ spent: 32_000, state: "close", looks: { ...rest.looks, out: true } })} />
</Story>
<Story asChild name="OurAi full check used up, nothing checks new posts">
  <OurAi
    {onback}
    {onagain}
    view={with_({ spent: 32_000, state: "close", looks: { ...rest.looks, out: true, shut: "money" } })}
  />
</Story>
<Story asChild name="OurAi no key for new posts">
  <OurAi
    {onback}
    {onagain}
    view={with_({
      looks: { on: true, shut: "none", out: false, paid: 0, free: 0, missed: 31, agreed: 47, of: 50, ...quiet },
    })}
  />
</Story>
<Story asChild name="OurAi used up for today">
  <OurAi
    {onback}
    {onagain}
    view={with_({ held: 1_250, state: "today", answers: { decisions: "resting", writer: "resting" } })}
  />
</Story>
<Story asChild name="OurAi stopped itself"><OurAi {onback} {onagain} view={stopped} /></Story>
<Story asChild name="OurAi stopped itself, lead">
  <OurAi {onback} {onagain} view={with_({ ...stopped.rest, owner: false })} />
</Story>
<Story asChild name="OurAi starting again">
  <OurAi {onback} {onagain} view={stopped} sample={{ saving: "again staff" }} />
</Story>
<Story asChild name="OurAi no limit">
  <OurAi
    {onback}
    {onagain}
    view={{
      spots: [],
      rest: {
        ...rest,
        limit: 0,
        spent: 0,
        state: "none",
        checked: 0,
        disagreed: 0,
        answers: { decisions: "resting", writer: "resting" },
        pages: { answers: "resting", cents: 0 },
      },
    }}
  />
</Story>
<Story asChild name="OurAi not checking new posts">
  <OurAi
    {onback}
    {onagain}
    view={with_({
      looks: { on: false, shut: null, out: false, paid: 0, free: 0, missed: 0, agreed: 0, of: 0, ...quiet },
    })}
  />
</Story>
<Story asChild name="OurAi first day of new posts">
  <OurAi
    {onback}
    {onagain}
    view={with_({
      looks: { on: true, shut: null, out: false, paid: 3, free: 0, missed: 0, agreed: 0, of: 0, ...quiet },
    })}
  />
</Story>
<Story asChild name="OurAi hides new posts">
  <OurAi {onback} {onagain} view={with_({ looks: { ...rest.looks, hides: "on", hid: 24, back: 1 } })} />
</Story>
<Story asChild name="OurAi hiding stopped itself">
  <OurAi {onback} {onagain} view={with_({ looks: { ...rest.looks, hides: "stopped", hid: 31, back: 4 } })} />
</Story>
<Story asChild name="OurAi hiding stopped itself, lead">
  <OurAi
    {onback}
    {onagain}
    view={with_({ owner: false, looks: { ...rest.looks, hides: "stopped", hid: 31, back: 4 } })}
  />
</Story>
<Story asChild name="OurAi nothing checks new posts">
  <OurAi
    {onback}
    {onagain}
    view={with_({
      stopped: ["rest_key"],
      looks: { on: true, shut: "key", out: false, paid: 0, free: 0, missed: 31, agreed: 47, of: 50, ...quiet },
    })}
  />
</Story>
<Story asChild name="OurAi limit reached, new posts off">
  <OurAi
    {onback}
    {onagain}
    view={with_({
      spent: 40_000,
      state: "reached",
      answers: { decisions: "resting", writer: "resting" },
      looks: { on: false, shut: null, out: false, paid: 0, free: 0, missed: 0, agreed: 0, of: 0, ...quiet },
    })}
  />
</Story>
<Story asChild name="OurAi lead"><OurAi {onback} {onagain} view={with_({ owner: false })} /></Story>
<Story asChild name="OurAi checker"><OurAi {onback} {onagain} view={{ spots, rest: null }} /></Story>
<Story asChild name="OurAi own">
  <OurAi
    {onback}
    {onagain}
    view={{
      spots: spots.map((one, n) => ({ ...one, own: (["yours", "on_your_game", "reported"] as const)[n - 1] ?? null })),
      rest: null,
    }}
  />
</Story>
<Story asChild name="OurAi all checked">
  <OurAi {onback} {onagain} view={{ spots: spots.map((one, n) => ({ ...one, agreed: n !== 2 })), rest: null }} />
</Story>
<Story asChild name="OurAi long">
  <OurAi
    {onback}
    {onagain}
    view={{
      spots: [
        spot("b", {
          thing: {
            kind: "maker",
            name: long,
            words: "a".repeat(200) + " " + "word ".repeat(80),
            changed: false,
            href: null,
          },
        }),
      ],
      rest: null,
    }}
  />
</Story>
<Story asChild name="OurAi agreeing">
  <OurAi {onback} {onagain} {view} sample={{ saving: "yes " + "b".repeat(24) }} />
</Story>
<Story asChild name="OurAi agree failed">
  <OurAi
    {onback}
    {onagain}
    {view}
    sample={{ wrong: "b".repeat(24), says: "We couldn’t confirm your decision. Try again." }}
  />
</Story>
<Story asChild name="OurAi disagree"><OurAi {onback} {onagain} {view} sample={{ asking: "b".repeat(24) }} /></Story>
<Story asChild name="OurAi disagree saving">
  <OurAi
    {onback}
    {onagain}
    {view}
    sample={{ asking: "b".repeat(24), typed: "It was a joke.", saving: "no " + "b".repeat(24) }}
  />
</Story>
<Story asChild name="OurAi disagree failed">
  <OurAi
    {onback}
    {onagain}
    {view}
    sample={{ asking: "b".repeat(24), typed: "It was a joke.", says: "We couldn’t confirm your decision. Try again." }}
  />
</Story>
<Story asChild name="OurAi change the limit">
  <OurAi {onback} {onagain} {view} sample={{ asking: "limit", typed: "400" }} />
</Story>
<Story asChild name="OurAi ask for more">
  <OurAi {onback} {onagain} view={with_({ owner: false, spent: 35_000, state: "close" })} sample={{ asking: "ask" }} />
</Story>
<Story asChild name="OurAi asked for more">
  <OurAi
    {onback}
    {onagain}
    view={with_({
      owner: false,
      spent: 35_000,
      state: "close",
      asks: [
        {
          id: "ask",
          kind: "ai_limit",
          about: { id: "", name: null },
          by: "Sam",
          mine: true,
          why: "It ran out on Friday.",
          at: "2026-12-22T13:00:00Z",
          seat: "own",
          cents: 60_000,
        },
      ],
    })}
  />
</Story>
<Story asChild name="OurAi limit saved">
  <OurAi {onback} {onagain} {view} sample={{ said: "Saved. It's in the record." }} />
</Story>
