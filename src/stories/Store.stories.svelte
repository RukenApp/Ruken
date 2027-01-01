<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { words as reviewWords } from "../lib/words/reviews/en.ts";
  import { GamePageScreen, loadAchievementsList, previewLook, type GamePage } from "../features/games/games.browser.ts";
  import { failedStore, pageOf, StorePage, StoreTile, tileOf } from "../features/store/store.browser.ts";
  import { words as w } from "../lib/words/store/en.ts";
  import sets from "./game-sets.json";
  import shot from "../../tests/support/sample-game/0.jpg";

  const { Story } = defineMeta({ title: "Games/Store" });
  const maker = "Pixel Fern";
  type Store = Parameters<typeof pageOf>[0];
  type Row = Store["rows"][number];
  const row = (name: string, says: string, priceCents = 299, more: Partial<Row> = {}): Row => ({
    id: name.replaceAll(" ", "-"),
    code: "sample",
    kind: "keep",
    name,
    says,
    priceCents,
    version: 1,
    picture: shot,
    lastDay: null,
    owned: false,
    over: false,
    paying: null,
    pressed: false,
    ...more,
  });
  // The longest name and words an extra may have.
  const longName = "Thunderstorm Lighthouse Adventures Boxes";
  const longSays = "Thirty stormy levels round the lighthouse, with a lantern to carry and a boat to steer. "
    .repeat(4)
    .slice(0, 300);
  const pass = row("Season 2 pass", "Every level added this season, and a gold lily pad.", 499, {
    kind: "pass",
    lastDay: "2027-01-31",
  });
  const ended = row("Season 1 pass", "Every level added in the first season.", 299, {
    kind: "pass",
    lastDay: "2026-10-31",
    over: true,
  });
  const hats = row("Party hats", "Six hats for your frog. They change how it looks, not how it jumps.", 199, {
    owned: true,
  });
  const extras = [
    row("Frog Island", "Twelve new levels on an island with its own music."),
    hats,
    row(longName, longSays, 3999, { picture: null }),
    row("Pond songs", "Ten songs to hop to."),
  ];
  const owned = (rows: Row[]) => rows.map(one => ({ ...one, owned: true }));
  const store = (rows: Row[], more: Partial<Store> = {}): Store => ({ state: "open", step: "card", rows, ...more });
  /** What the server reads. The words are written by its own functions, as on the page. */
  const stores: Record<string, Store> = {
    ready: store([pass, ...extras, ended]),
    "extras only": store(extras),
    "long pass": store([{ ...pass, name: longName, says: longSays, picture: null }]),
    owned: store(owned([pass, ...extras])),
    "season over": store([extras[0]!, ended]),
    "own game": store([pass, ...extras], { step: "none" }),
    paused: store([pass, ...extras], { state: "paused", step: "none" }),
    "store-off": store(owned(extras.slice(0, 2)), { state: "store-off", step: "none" }),
    none: store([]),
  };
  const view = (name: string, draw: typeof pageOf | typeof tileOf) =>
    stores[name] ? draw(stores[name], maker, w, "en")! : failedStore(w);
  const game: GamePage = {
    state: "ready",
    name: "Moss Runner",
    slug: "moss-runner",
    maker,
    signedIn: true,
    needsCheck: false,
    about: "Run, jump and float through a mossy forest.",
    age: "age_7",
    marks: [],
    why: [],
    also: [],
    tags: ["Arcade"],
    controls: ["gamepad"],
    players: ["Single player"],
    languages: ["English"],
    released: new Date("2026-12-01T18:00Z"),
    bytes: 6250000,
    week: 528,
    media: [{ kind: "picture", label: "First light", src: shot, poster: shot }],
    updates: [],
    achievements: [],
    versions: [],
    more: [],
  };
  const look = previewLook({ set: 263, order: [0, 1, 2, 3], font: "young" }, sets);
  const retry = () => new Promise<void>(() => {});

  const AchievementsList = await loadAchievementsList();
</script>

{#snippet onGame(name: string, themed = false)}
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={{ ...game, look: themed ? look : null }}
    onback={() => {}}
  >
    {#snippet store()}<StoreTile store={view(name, tileOf)} {retry} />{/snippet}
  </GamePageScreen>
{/snippet}
{#snippet onPage(name: string, themed = false)}
  <GamePageScreen
    Achievements={AchievementsList}
    game={{ ...game, look: themed ? look : null }}
    inner="store"
    onback={() => {}}
  >
    {#snippet store()}<StorePage store={view(name, pageOf)} {retry} />{/snippet}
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
