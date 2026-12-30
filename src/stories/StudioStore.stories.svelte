<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { ExtraQuestion, ExtraScreen, GameHome, StoreRoom, type MyExtra } from "../features/studio/studio.browser.ts";
  import { words as w } from "../lib/words/selling/en.ts";
  import shot from "../../tests/support/sample-game/0.jpg";

  const { Story } = defineMeta({ title: "Studio/Store" });
  const visit = () => undefined;
  const game = { slug: "moss-runner", name: "Moss Runner" };
  const home = { ...game, state: "live", everLive: true, sent: false, soon: null, parts: [], other: false },
    store = { selling: 2, waiting: 1, closed: null };
  const asked = { visit, slug: game.slug, today: "2026-12-23" };
  const own = (state: MyExtra["state"], name: string, more: Partial<MyExtra> = {}): MyExtra => ({
    id: name,
    code: name.toLowerCase().replaceAll(" ", "-"),
    codeFixed: state !== "draft",
    kind: "keep",
    name,
    says: "Twelve new levels on an island with its own music.",
    priceCents: 299,
    youGetCents: 182,
    picture: shot,
    lastDay: null,
    state,
    words: w.state[state],
    sold: 0,
    change: null,
    why: null,
    ...more,
  });
  /** An extra with a change to its price beside it. */
  const beside = (state: "draft" | "waiting" | "sent_back", extra: MyExtra): MyExtra => {
    const { kind, name, says, picture, lastDay } = extra;
    return {
      ...extra,
      change: { kind, name, says, picture, lastDay, priceCents: 499, youGetCents: 318, state, words: w.state[state] },
    };
  };
  const why = "What players get isn't what you wrote. Change the words or your game. The hats are blue.";
  const island = own("in_store", "Frog Island", { sold: 214 });
  const pass = own("in_store", "Moss Pass", {
    kind: "pass",
    lastDay: "2027-03-31",
    priceCents: 499,
    youGetCents: 318,
    sold: 31,
  });
  const hats = own("waiting", "Hat Pack", { priceCents: 99, youGetCents: 46, picture: null });
  const caves = own("draft", "Cave Levels", { priceCents: null, youGetCents: null, picture: null });
  // The longest name, words, code and count an extra may have.
  const long = beside(
    "sent_back",
    own("in_store", "Thunderstorm Lighthouse Adventures Boxes", {
      says: "Thirty stormy levels round the lighthouse, with a lantern to carry. ".repeat(5).slice(0, 300),
      priceCents: 3999,
      youGetCents: 2698,
      sold: 1204567,
      why,
    }),
  );
  const rows = [
    pass,
    island,
    hats,
    caves,
    own("sent_back", "Gold frog", { why }),
    own("over", "Autumn Pass", { kind: "pass", lastDay: "2026-10-31", sold: 9 }),
    own("off", "Rain levels", { sold: 96 }),
    long,
    own("draft", "", {
      id: "new",
      name: null,
      code: null,
      says: null,
      priceCents: null,
      youGetCents: null,
      picture: null,
    }),
  ];
  /** One whose sales aren't counted yet has no amount. */
  const yours = { [pass.id]: 9858, [island.id]: 38_926, [long.id]: 3_249_921_766 };
</script>

<Story asChild name="home of a new game that waits">
  <GameHome
    game={{ ...home, state: "waiting", everLive: false }}
    waiting="We're looking at it. Come back here to see when it's live."
    store={{ ...store, selling: 0 }}
  />
</Story>
<Story asChild name="home of a game that is off">
  <GameHome game={{ ...home, state: "taken_off" }} store={{ ...store, closed: "gameOff" }} />
</Story>
<Story asChild name="home before buying opens"><GameHome game={home} store={{ ...store, closed: "notOpen" }} /></Story>
<Story asChild name="home turned off"><GameHome game={home} store={{ ...store, closed: "ruken" }} /></Story>
<Story asChild name="home failed"><GameHome game={home} store={null} /></Story>
<Story asChild name="room ready"><StoreRoom {visit} {...game} extras={rows} {yours} closed={null} /></Story>
<Story asChild name="room empty"><StoreRoom {visit} {...game} extras={[]} closed={null} /></Story>
<Story asChild name="room before buying opens">
  <StoreRoom {visit} {...game} extras={[pass, island]} closed="notOpen" />
</Story>
<Story asChild name="room turned off"><StoreRoom {visit} {...game} extras={[pass, island]} closed="ruken" /></Story>
<Story asChild name="room of a game that is off">
  <StoreRoom {visit} {...game} extras={[pass, caves]} closed="gameOff" />
</Story>
<Story asChild name="room failed"><StoreRoom {visit} {...game} extras={null} closed={null} /></Story>
<Story asChild name="extra live"><ExtraScreen {visit} slug={game.slug} extra={island} yours={38_926} /></Story>
<Story asChild name="extra season pass"><ExtraScreen {visit} slug={game.slug} extra={pass} /></Story>
<Story asChild name="extra season over">
  <ExtraScreen
    {visit}
    slug={game.slug}
    extra={own("over", "Autumn Pass", { kind: "pass", lastDay: "2026-10-31", sold: 9 })}
  />
</Story>
<Story asChild name="extra taking it out"><ExtraScreen {visit} slug={game.slug} extra={island} ask="take-off" /></Story>
<Story asChild name="extra out, with undo">
  <ExtraScreen {visit} slug={game.slug} extra={{ ...island, state: "off", words: w.state.off }} takenOut />
</Story>
<Story asChild name="extra check and send">
  <ExtraScreen {visit} slug={game.slug} extra={own("draft", "Cave Levels")} />
</Story>
<Story asChild name="extra failed">
  <ExtraScreen {visit} slug={game.slug} extra={own("draft", "Cave Levels")} sample={w.wrong.notSent} />
</Story>
<Story asChild name="extra deleting it">
  <ExtraScreen {visit} slug={game.slug} extra={own("draft", "Cave Levels")} ask="remove" />
</Story>
<Story asChild name="extra before buying opens">
  <ExtraScreen {visit} slug={game.slug} extra={island} closed="notOpen" />
</Story>
<Story asChild name="extra turned off"><ExtraScreen {visit} slug={game.slug} extra={island} closed="ruken" /></Story>
<Story asChild name="extra of a game that is off">
  <ExtraScreen {visit} slug={game.slug} extra={beside("draft", island)} closed="gameOff" />
</Story>
<Story asChild name="extra waiting"><ExtraScreen {visit} slug={game.slug} extra={hats} /></Story>
<Story asChild name="extra sent back">
  <ExtraScreen {visit} slug={game.slug} extra={own("sent_back", "Gold frog", { why })} inbox />
</Story>
<Story asChild name="extra with a change">
  <ExtraScreen {visit} slug={game.slug} extra={beside("draft", island)} />
</Story>
<Story asChild name="extra with a change waiting">
  <ExtraScreen {visit} slug={game.slug} extra={beside("waiting", island)} />
</Story>
<Story asChild name="extra with a change sent back, long">
  <ExtraScreen {visit} slug={game.slug} extra={long} yours={3_249_921_766} />
</Story>
<Story asChild name="question kind"><ExtraQuestion {...asked} step="kind" extra={null} /></Story>
<Story asChild name="question kind, a season pass">
  <ExtraQuestion {...asked} step="kind" extra={own("draft", "Moss Pass", { kind: "pass", lastDay: "2027-03-31" })} />
</Story>
<Story asChild name="question kind, another day">
  <ExtraQuestion {...asked} step="kind" extra={own("draft", "Moss Pass", { kind: "pass", lastDay: "2027-02-14" })} />
</Story>
<Story asChild name="question name">
  <ExtraQuestion {...asked} step="name" extra={own("draft", "", { name: null, code: null })} />
</Story>
<Story asChild name="question name with no code in it">
  <ExtraQuestion {...asked} step="name" extra={own("draft", "カエルの島", { code: "kaeru" })} />
</Story>
<Story asChild name="question name of one that was sent">
  <ExtraQuestion {...asked} step="name" extra={own("draft", "Cave Levels", { codeFixed: true })} />
</Story>
<Story asChild name="question what players get">
  <ExtraQuestion {...asked} step="says" extra={{ ...caves, says: null }} />
</Story>
<Story asChild name="question what players get, with a picture">
  <ExtraQuestion {...asked} step="says" extra={{ ...long, change: null, state: "draft" }} />
</Story>
<Story asChild name="question what players get, changing it">
  <ExtraQuestion {...asked} step="says" extra={island} onechange />
</Story>
<Story asChild name="question price"><ExtraQuestion {...asked} step="price" extra={caves} /></Story>
<Story asChild name="question price, changing it">
  <ExtraQuestion {...asked} step="price" extra={beside("draft", island)} onechange />
</Story>
