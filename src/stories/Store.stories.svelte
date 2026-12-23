<script module lang="ts">
  import type { ComponentProps } from "svelte";
  import { defineMeta } from "@storybook/sveltekit";
  import { GamePageScreen, previewLook, type GamePage } from "../features/games/games.browser.ts";
  import { StorePage, StoreTile } from "../features/store/store.browser.ts";
  import { words as w } from "../lib/words/store/en.ts";
  import sets from "./game-sets.json";
  import shot from "../../tests/support/sample-game/0.jpg";

  const { Story } = defineMeta({ title: "Games/Store" });
  const maker = "Pixel Fern";
  type View = ComponentProps<typeof StorePage>["store"];
  type Row = View["extras"][number];
  /** The server writes these words (rows.ts). A story writes the same ones, a row at a time. */
  function row(name: string, says: string, state: Row["state"], price = "$2.99", more: Partial<Row> = {}): Row {
    const pass = more.kind === "pass";
    return {
      id: name.replaceAll(" ", "-"), code: "sample", kind: "keep", name, says, priceCents: 299, version: 1, picture: shot, lastDay: null,
      owned: state === "owned", over: state === "season-over", state, kicker: pass ? w.pass : undefined,
      action: { buy: pass ? w.buyPass(name, price) : w.buy(price), owned: w.owned, "price-only": price, "season-over": undefined }[state], ...more,
    };
  }
  // The longest name and words an extra may have.
  const longName = "Thunderstorm Lighthouse Adventures Boxes";
  const longSays = "Thirty stormy levels round the lighthouse, with a lantern to carry and a boat to steer. ".repeat(4).slice(0, 300);
  const pass = (state: Row["state"], name = "Season 2 pass") =>
    row(name, "Every level added this season, and a gold lily pad.", state, "$4.99", { kind: "pass", note: w.until("January 31, 2027") });
  const ended = row("Season 1 pass", "Every level added in the first season.", "season-over", "$2.99", { kind: "pass", note: w.over });
  const extras = (state: Row["state"]) => [
    row("Frog Island", "Twelve new levels on an island with its own music.", state),
    row("Party hats", "Six hats for your frog. They change how it looks, not how it jumps.", "owned"),
    row(longName, longSays, state, "$39.99", { picture: null }),
    row("Pond songs", "Ten songs to hop to.", state),
  ];
  const stores: Record<string, Partial<View>> = {
    ready: { pass: pass("buy"), once: w.page.once, extras: [...extras("buy"), ended] },
    "extras only": { extras: extras("buy") },
    "long pass": { pass: { ...pass("buy", longName), says: longSays, picture: null }, once: w.page.once },
    owned: { pass: pass("owned"), extras: extras("owned") },
    "season over": { pass: ended, extras: extras("buy").slice(0, 1) },
    "own game": { pass: pass("price-only"), extras: extras("price-only") },
    paused: { state: "paused", heading: w.paused, pass: pass("price-only"), extras: extras("price-only") },
    "store-off": { state: "store-off", heading: w.paused, extras: extras("owned").slice(0, 2) },
    none: { state: "none", heading: w.tile.none, line: w.tile.noneLine(maker) },
    failed: { state: "failed", heading: w.page.failed, line: w.page.failedLine },
  };
  function view(name: string, tile: boolean): View {
    const store: View = { state: "ready", title: w.title, extras: [], ...stores[name] };
    const count = store.extras.length + (store.pass ? 1 : 0);
    if (tile) return { ...store, line: store.line ?? w.tile.from(maker), more: count ? w.tile.all(count) : undefined,
      extras: store.extras.filter(one => !one.over).slice(0, 3) };
    return { ...store, more: store.pass && count > 1 ? w.page.more : undefined, last: count ? w.page.noRefunds : undefined };
  }
  const game: GamePage = {
    state: "ready", name: "Moss Runner", slug: "moss-runner", maker, signedIn: true, needsCheck: false,
    about: "Run, jump and float through a mossy forest.", age: "age_7", marks: [], tags: ["Arcade"], controls: ["gamepad"],
    players: ["Single player"], languages: ["English"], released: new Date("2026-12-01T18:00Z"), bytes: 6250000, week: 528,
    media: [{ kind: "picture", label: "First light", src: shot, poster: shot }], updates: [], achievements: [], more: [],
  };
  const look = previewLook({ set: 263, order: [0, 1, 2, 3], font: "young" }, sets);
  const retry = () => new Promise<void>(() => {});
</script>
{#snippet onGame(name: string, themed = false)}
  <GamePageScreen game={{ ...game, look: themed ? look : null }} onback={() => {}}>
    {#snippet store()}<StoreTile store={view(name, true)} {retry} />{/snippet}
  </GamePageScreen>
{/snippet}
{#snippet onPage(name: string, themed = false)}
  <GamePageScreen game={{ ...game, look: themed ? look : null }} inner="store" onback={() => {}}>
    {#snippet store()}<StorePage store={view(name, false)} {retry} />{/snippet}
  </GamePageScreen>
{/snippet}
<Story asChild name="tile ready">{@render onGame("ready")}</Story>
<Story asChild name="tile ready Wada">{@render onGame("ready", true)}</Story>
<Story asChild name="tile extras only">{@render onGame("extras only")}</Story>
<Story asChild name="tile long pass">{@render onGame("long pass")}</Story>
<Story asChild name="tile owned">{@render onGame("owned")}</Story>
<Story asChild name="tile season over">{@render onGame("season over")}</Story>
<Story asChild name="tile paused">{@render onGame("paused")}</Story>
<Story asChild name="tile store-off">{@render onGame("store-off")}</Story>
<Story asChild name="tile none">{@render onGame("none")}</Story>
<Story asChild name="tile failed">{@render onGame("failed")}</Story>
<Story asChild name="page ready">{@render onPage("ready")}</Story>
<Story asChild name="page ready Wada">{@render onPage("ready", true)}</Story>
<Story asChild name="page extras only">{@render onPage("extras only")}</Story>
<Story asChild name="page long pass">{@render onPage("long pass")}</Story>
<Story asChild name="page owned">{@render onPage("owned")}</Story>
<Story asChild name="page season over">{@render onPage("season over")}</Story>
<Story asChild name="page own game">{@render onPage("own game")}</Story>
<Story asChild name="page paused">{@render onPage("paused")}</Story>
<Story asChild name="page store-off">{@render onPage("store-off")}</Story>
<Story asChild name="page none">{@render onPage("none")}</Story>
<Story asChild name="page failed">{@render onPage("failed")}</Story>
