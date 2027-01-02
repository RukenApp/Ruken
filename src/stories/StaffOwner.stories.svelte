<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { Owner, type OwnerView } from "../features/staff/staff.browser.ts";
  const { Story } = defineMeta({ title: "Staff" });
  const onback = () => {},
    onagain = async () => {},
    id = (letter: string) => letter.repeat(24);
  const names = [
    "cloudflare",
    "neon",
    "twilio",
    "resend",
    "github",
    "sentry",
    "posthog",
    "didit",
    "coinflow",
    "decisions",
    "writer",
    "openai",
    "anthropic",
    "pictures",
    "links",
    "domain",
  ] as const;
  const free = ["github", "sentry", "posthog", "didit"],
    unused = ["coinflow", "decisions", "writer", "openai", "pictures", "links"];
  const view: OwnerView = {
    now: Date.parse("2026-12-17T18:00Z"),
    today: "2026-12-17",
    asks: [],
    lost: [],
    looks: [],
    away: null,
    invites: { only: false, n: 0, waiting: [], links: [] },
    ai: { spent: 12_050, limit: 40_000 },
    people: [
      { id: id("s"), name: "Sam", job: "lead", ticks: [], version: "lead" },
      { id: id("t"), name: "Theo", job: "checker", ticks: ["help"], version: "checker" },
      { id: id("k"), name: "Kai", job: "help", ticks: [], version: "help" },
    ],
    services: names.map(name => ({
      name,
      use: free.includes(name) ? "free" : unused.includes(name) ? "notUsed" : name === "anthropic" ? "counted" : "own",
    })),
  };
  const token = "Qm7xT2vKp9LrWz4NbYd8Fg",
    link = "https://ruken.io/i/" + token;
  const invites: OwnerView["invites"] = {
    only: true,
    n: 60,
    waiting: [
      { id: id("d"), name: "Dana", handle: "dana", since: "2026-12-15T18:00Z" },
      {
        id: id("j"),
        name: "Bartholomew Featherstonehaugh-Cholmondeley",
        handle: "bartholomew_featherston",
        since: "2026-12-16T18:00Z",
      },
      { id: id("n"), name: "Player", handle: null, since: "2026-12-17T18:00Z" },
    ],
    links: [
      { token, link, places: 5, used: 0, madeAt: "2026-12-16T18:00Z", off: false },
      { token: token.replace("Q", "R"), link, places: 10, used: 10, madeAt: "2026-12-15T18:00Z", off: false },
      { token: token.replace("Q", "S"), link, places: 1, used: 0, madeAt: "2026-12-14T18:00Z", off: true },
    ],
  };
  const busy: OwnerView = {
    ...view,
    looks: [
      { id: id("k"), name: "Kai", n: 34 },
      { id: id("t"), name: "Theo", n: 1 },
    ],
    lost: [{ id: id("s"), name: "Sam" }],
    asks: [
      {
        id: "ask",
        kind: "ai_limit",
        about: { id: "", name: null },
        by: "Sam",
        mine: false,
        why: "It ran out on Friday.",
        at: "2026-12-17T16:00Z",
        seat: "second",
        cents: 60_000,
      },
      {
        id: "ban",
        kind: "ban",
        about: { id: id("m"), name: "Mossy" },
        by: "Sam",
        mine: false,
        reason: "scam",
        why: "They asked three players for their passwords.",
        at: "2026-12-17T15:00Z",
        seat: "second",
      },
    ],
  };
  const away = { from: "2026-12-17T06:00Z", until: "2026-12-28T06:00Z", cover: { id: id("s"), name: "Sam" } };
</script>

<Story asChild name="Owner quiet"><Owner {onback} {onagain} {view} /></Story>
<Story asChild name="Owner asked"><Owner {onback} {onagain} view={busy} /></Story>
<Story asChild name="Owner wait list"><Owner {onback} {onagain} view={{ ...view, invites }} /></Story>
<Story asChild name="Owner make an invite">
  <Owner {onback} {onagain} view={{ ...view, invites }} sample={{ invite: { places: "5" } }} />
</Story>
<Story asChild name="Owner invite made">
  <Owner {onback} {onagain} view={{ ...view, invites }} sample={{ invite: { made: token } }} />
</Story>
<Story asChild name="Owner solo"><Owner {onback} {onagain} view={{ ...view, people: [] }} /></Story>
<Story asChild name="Owner away"><Owner {onback} {onagain} view={{ ...view, away }} /></Story>
<Story asChild name="Owner away, no cover">
  <Owner {onback} {onagain} view={{ ...view, away: { ...away, cover: null } }} />
</Story>
<Story asChild name="Owner away later">
  <Owner {onback} {onagain} view={{ ...view, away: { ...away, from: "2026-12-20T06:00Z" } }} />
</Story>
<Story asChild name="Owner away later, no cover">
  <Owner {onback} {onagain} view={{ ...view, away: { ...away, from: "2026-12-20T06:00Z", cover: null } }} />
</Story>
<Story asChild name="Owner going away">
  <Owner
    {onback}
    {onagain}
    {view}
    sample={{ asking: "away", picked: id("s"), from: "2026-12-18", until: "2026-12-28" }}
  />
</Story>
<Story asChild name="Owner give a room">
  <Owner {onback} {onagain} {view} sample={{ asking: "money", picked: id("k") }} />
</Story>
<Story asChild name="Owner take a room back">
  <Owner {onback} {onagain} {view} sample={{ asking: "help", picked: id("t") }} />
</Story>
