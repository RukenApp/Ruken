<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { words as reviewWords } from "../lib/words/reviews/en.ts";
  import { loadFanTile, type GameFans } from "../features/creators/creators.browser.ts";
  import {
    previewLook,
    type EditorState,
    loadThemeEditor,
    GamePageScreen,
    loadAchievementsList,
    loadTranslated,
    loadGrownUpGate,
    loadVersionPick,
    type Gate,
    type GamePage,
  } from "../features/games/games.browser.ts";
  import { loadPlaytestNotes } from "../features/playtest/playtest.browser.ts";
  import { loadPostReport } from "../features/actions/actions.browser.ts";
  import Button from "../lib/ui/Button.svelte";
  import { pickGamePageWords } from "../lib/words/gamepage/index.ts";
  import AsLive from "./AsLive.svelte";
  import Toast from "../lib/ui/Toast.svelte";
  import PageColours from "../lib/ui/PageColours.svelte";
  import { words as copy } from "../lib/words/actions/en.ts";
  import wide from "./clips/wide.mp4";
  import poster from "./clips/ladder/wide/poster.jpg";
  import banner from "./orbit-banner.svg";
  import shot from "../../tests/support/sample-game/0.jpg";

  const { Story } = defineMeta({ title: "Games/Game page" });
  const PlaytestNotes = await loadPlaytestNotes();
  const game: GamePage = {
    state: "ready",
    name: "Orbit Hop",
    slug: "orbit-hop",
    maker: "Pixel Fern",
    signedIn: true,
    needsCheck: false,
    line: "Fall, catch, fall again.",
    about: "Guide your flying saucer through the falling stars. Can you catch ten in a row?",
    age: "age_7",
    marks: [],
    why: ["Fighting", "Rude words", "A few jokes only grown-ups get."],
    also: ["Subtitles", "Flashing lights"],
    tags: ["Arcade", "Relaxing"],
    controls: ["gamepad", "touch", "keyboard_mouse"],
    players: ["Single player"],
    languages: ["English"],
    released: new Date("2026-12-01T18:00Z"),
    bytes: 6250000,
    week: 528,
    media: [
      { kind: "video", label: "Orbit Hop", src: wide, poster, length: "0:12" },
      ...["First light", "A handful", "Constellation"].map(label => ({
        kind: "picture" as const,
        label,
        src: shot,
        poster: shot,
      })),
    ],
    updates: [
      {
        title: "A faster fall",
        body: "Every star you catch makes the next one fall faster.",
        picture: shot,
        date: new Date("2026-12-08T12:00Z"),
      },
    ],
    achievements: [
      { earned: true, retired: false, title: "First light", description: "Catch a star.", percent: 86 },
      { earned: false, retired: false, title: "A handful", description: "Catch five stars.", percent: 31 },
      { earned: false, retired: false, title: null, description: null, percent: "few" as const },
      { earned: true, retired: true, title: "Old bridge", description: "Cross the old bridge.", percent: 9 },
      { earned: true, retired: false, title: "Early bird", description: "Play in the first week.", percent: null },
      { earned: false, retired: false, title: "Night owl", description: "Play at midnight.", percent: null },
    ],
    versions: [],
    more: [{ name: "Moss Runner", slug: "moss-runner", poster }],
  };
  /** A small game: no line of its own, no tags, nobody counted yet and no other game by its maker. */
  const plain: GamePage = {
    ...game,
    line: "",
    tags: [],
    also: [],
    why: [],
    week: null,
    media: [game.media[0]!, { ...game.media[0]!, label: "Second clip" }],
    updates: [],
    more: [],
  };
  import sets from "./game-sets.json";
  const look = { set: 263, order: [0, 1, 2, 3], font: "young" as const };
  const custom = { ...game, media: game.media.slice(1), look: previewLook(look, sets), banner };
  /** Its maker added Arabic, which runs from the right, and hasn't written the second achievement in it. */
  const arabic: GamePage = {
    ...game,
    about: "وجّه صحنك الطائر بين النجوم المتساقطة. هل تلتقط عشرًا متتالية؟",
    aboutIn: "ar",
    updates: [{ ...game.updates[0]!, title: "سقوط أسرع", body: "كل نجمة تلتقطها تجعل التالية تسقط أسرع.", in: "ar" }],
    achievements: game.achievements.map((award, at) =>
      at ? award : ({ ...award, title: "أول ضوء", description: "التقط نجمة.", in: "ar" } as typeof award),
    ),
  };
  /** Our AI put it in Spanish, so each part says so and has its original one press away. */
  const translated: GamePage = {
    ...game,
    about: "Guía tu platillo volador entre estrellas que caen. ¿Atraparás diez seguidas?",
    aboutIn: "es",
    aboutWas: game.about,
    updates: [
      {
        ...game.updates[0]!,
        title: "Caídas más rápidas",
        body: "Cada estrella que atrapas hace que la siguiente caiga más rápido.",
        in: "es",
        was: { title: game.updates[0]!.title, body: game.updates[0]!.body },
      },
    ],
    achievements: game.achievements.map((award, at) =>
      at
        ? award
        : ({
            ...award,
            title: "Primera luz",
            description: "Atrapa una estrella.",
            in: "es",
            was: { title: award.title, description: award.description },
          } as typeof award),
    ),
  };
  const release = new Date(2027, 0, 30, 12);
  const soonGame = { ...game, signedIn: true, released: new Date("2027-03-12T18:00Z") };
  const live = [{ name: "Rosa", post: "live".padEnd(24, "x"), watching: 1200, place: "twitch" as const }];
  const fans: GameFans = {
    slug: game.slug,
    kind: "both",
    mine: false,
    on: true,
    clips: ["Rosa", "Kai", "Ana", "Someone with a very long name"].map((name, i) => ({
      name,
      post: "c" + String(i).padStart(23, "0"),
      poster,
    })),
  };
  const FanTile = await loadFanTile(),
    VersionPick = await loadVersionPick();
  const picks = {
    ...game,
    versions: [
      { code: "classic", name: "Classic version", line: "The first ten levels, as they were in 2024." },
      { code: "uncensored", name: "Uncensored version", line: "More blood and scarier bosses." },
    ],
  };

  const AchievementsList = await loadAchievementsList();
</script>

{#snippet fanPage(tile: GameFans)}
  <GamePageScreen Achievements={AchievementsList} {reviewWords} game={tile.mine ? custom : game} own={tile.mine}>
    {#snippet fansSlot()}<div class="fans"><FanTile {poster} fans={tile} visit={() => {}} /></div>{/snippet}
  </GamePageScreen>
{/snippet}
<Story asChild name="GamePageScreen in Arabic">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} game={arabic} />
</Story>
<Story asChild name="GamePageScreen translated for its reader">
  {#await loadTranslated() then part}
    <GamePageScreen
      Achievements={AchievementsList}
      {reviewWords}
      note={part?.note}
      game={part?.asAsked(translated) ?? translated}
    />
  {/await}
</Story>
<Story asChild name="GamePageScreen needs a gamepad">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={{ ...game, controls: ["gamepad"], released: null, players: [], also: [], why: [] }}
  />
</Story>
<Story asChild name="Fans live">{@render fanPage({ ...fans, live })}</Story>
<Story asChild name="Fans live maker">{@render fanPage({ ...fans, live, mine: true })}</Story>
<Story asChild name="Streams alone">{@render fanPage({ ...fans, live, kind: "streams", clips: [] })}</Story>
<Story asChild name="Streams empty">{@render fanPage({ ...fans, kind: "streams", clips: [] })}</Story>
<Story asChild name="Fan clips empty">{@render fanPage({ ...fans, clips: [] })}</Story>
<Story asChild name="Fan clips">{@render fanPage(fans)}</Story>
<Story asChild name="Fan clips maker">{@render fanPage({ ...fans, mine: true })}</Story>
<Story asChild name="Fan clips maker off">{@render fanPage({ ...fans, mine: true, clips: [], on: false })}</Story>
{#snippet playtest(action: "ask" | "asked" | "play")}
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={soonGame}
    soon
    badge={action !== "play"}
    picked={action === "play"}
    onback={() => {}}
  >
    {#snippet notes(onplay)}
      <PlaytestNotes game={soonGame} soon look={{ badge: action !== "play", action }} {onplay} />
    {/snippet}
  </GamePageScreen>
{/snippet}
<Story asChild name="GamePageScreen out soon can-ask">{@render playtest("ask")}</Story>
<Story asChild name="GamePageScreen asked">{@render playtest("asked")}</Story>
<Story asChild name="GamePageScreen picked">{@render playtest("play")}</Story>
<Story asChild name="GamePageScreen ready">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    {game}
    now={new Date("2026-12-11T12:00Z")}
    handle="pixelfern"
    onback={() => {}}
  />
</Story>
<Story asChild name="GamePageScreen signed out">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={{ ...game, signedIn: false }}
    handle="pixelfern"
    onback={() => {}}
  />
</Story>
<Story asChild name="GamePageScreen own">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} {game} own handle="pixelfern" onback={() => {}} />
</Story>
<Story asChild name="GamePageScreen own Wada">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={custom}
    own
    handle="pixelfern"
    onback={() => {}}
  />
</Story>
<Story asChild name="GamePageScreen hidden players">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={{ ...game, week: null }}
    handle="pixelfern"
    onback={() => {}}
  />
</Story>
<Story asChild name="GamePageScreen as live own">
  <AsLive>
    <GamePageScreen
      Achievements={AchievementsList}
      {reviewWords}
      game={plain}
      own
      handle="pixelfern"
      onback={() => {}}
    />
  </AsLive>
</Story>
<Story asChild name="GamePageScreen as live long words">
  <AsLive>
    <GamePageScreen
      Achievements={AchievementsList}
      {reviewWords}
      game={{ ...game, about: Array(12).fill(game.about).join("\n\n") }}
      handle="pixelfern"
      onback={() => {}}
    />
  </AsLive>
</Story>
<Story asChild name="GamePageScreen as live one picture">
  <AsLive>
    <GamePageScreen
      Achievements={AchievementsList}
      {reviewWords}
      game={{ ...plain, media: game.media.slice(1, 2) }}
      onback={() => {}}
    />
  </AsLive>
</Story>
<Story asChild name="GamePageScreen as live no pictures">
  <AsLive>
    <GamePageScreen
      Achievements={AchievementsList}
      {reviewWords}
      game={{ ...plain, media: [] }}
      own
      onback={() => {}}
    />
  </AsLive>
</Story>
<Story asChild name="GamePageScreen get help">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} game={{ ...game, signedIn: true }} onback={() => {}}>
    {#snippet help()}<Button variant="quiet">{pickGamePageWords("en").help(game.maker)}</Button>{/snippet}
  </GamePageScreen>
</Story>
<Story asChild name="GamePageScreen updates">
  <GamePageScreen Achievements={AchievementsList} {game} inner="updates" onback={() => {}} />
</Story>
<Story asChild name="GamePageScreen achievements">
  <GamePageScreen Achievements={AchievementsList} {game} inner="achievements" onback={() => {}} />
</Story>
<Story asChild name="GamePageScreen gone">
  <GamePageScreen
    Achievements={AchievementsList}
    onback={() => {}}
    game={{ state: "gone", name: game.name, maker: game.maker, removed: false }}
  />
</Story>
<Story asChild name="GamePageScreen missing">
  <GamePageScreen Achievements={AchievementsList} onback={() => {}} game={{ state: "missing" }} />
</Story>
<Story asChild name="GamePageScreen offline">
  <GamePageScreen Achievements={AchievementsList} onback={() => {}} game={{ state: "offline" }} />
</Story>
{#snippet gate(initial: Gate)}
  {#await loadGrownUpGate() then GrownUpGate}
    <GrownUpGate {initial} marks={initial === "start" ? ["gore", "drugs"] : ["gore"]} />
  {/await}
{/snippet}
<Story asChild name="GrownUpGate start">{@render gate("start")}</Story>
<Story asChild name="GrownUpGate waiting">{@render gate("waiting")}</Story>
<Story asChild name="GrownUpGate passed">{@render gate("passed")}</Story>
<Story asChild name="GrownUpGate failed">{@render gate("failed")}</Story>
<Story asChild name="GrownUpGate didn't load">{@render gate("unavailable")}</Story>
<Story asChild name="GrownUpGate used up today">{@render gate("many")}</Story>

<Story asChild name="GamePageScreen custom">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} game={custom} onback={() => {}} />
</Story>
{#snippet edit(initial: EditorState, rejected = false)}
  {#await loadThemeEditor() then ThemeEditor}
    <ThemeEditor
      {initial}
      game={custom}
      editor={{ sets, look, held: initial === "held", rejected }}
      onclose={() => {}}
    />
  {/await}
{/snippet}
<Story asChild name="ThemeEditor rest">{@render edit("rest")}</Story>
<Story asChild name="ThemeEditor colours">{@render edit("colours")}</Story>
<Story asChild name="ThemeEditor swap">{@render edit("swap")}</Story>
<Story asChild name="ThemeEditor font">{@render edit("font")}</Story>
<Story asChild name="ThemeEditor banner">{@render edit("banner")}</Story>
<Story asChild name="ThemeEditor adding">{@render edit("adding")}</Story>
<Story asChild name="ThemeEditor saving">{@render edit("saving")}</Story>
<Story asChild name="ThemeEditor saved">{@render edit("saved")}</Story>
<Story asChild name="ThemeEditor held">{@render edit("held")}</Story>
<Story asChild name="ThemeEditor failed">{@render edit("failed")}</Story>
<Story asChild name="ThemeEditor leave">{@render edit("leave")}</Story>
<Story asChild name="ThemeEditor rejected">{@render edit("banner", true)}</Story>

<Story asChild name="GamePageScreen report">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={{ ...game, signedIn: true }}
    initialReport={{ phase: "rest" }}
  />
</Story>
<Story asChild name="GamePageScreen custom report">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={{ ...custom, signedIn: true }}
    initialReport={{ phase: "rest", saved: { reason: "ads", note: "An ad after every level." } }}
  />
</Story>
<Story asChild name="GamePageScreen report signed out">
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    game={{ ...game, signedIn: false }}
    initialReport={{ phase: "signedOut" }}
  />
</Story>
<Story asChild name="GamePageScreen report own game">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} {game} initialReport={{ phase: "own" }} />
</Story>
<Story asChild name="GamePageScreen report limited">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} {game} initialReport={{ phase: "limited" }} />
</Story>
<Story asChild name="GamePageScreen report failed">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} {game} initialReport={{ phase: "failed" }} />
</Story>
<Story asChild name="GamePageScreen report thanks">
  <GamePageScreen Achievements={AchievementsList} {reviewWords} {game} initialReport={{ phase: "thanks" }} />
</Story>

{#snippet actions(
  state:
    | "head"
    | "followfail"
    | "own"
    | "staff"
    | "soon"
    | "wished"
    | "unwished"
    | "wishfail"
    | "today"
    | "outnow"
    | "news"
    | "newsoff",
  themed = false,
)}
  {@const soon = ["own", "staff", "soon", "wished", "unwished", "wishfail", "today"].includes(state)}
  {@const now = state === "today" ? new Date(2027, 0, 30, 9, 46) : new Date(2027, 0, soon ? 28 : 31)}
  <GamePageScreen
    Achievements={AchievementsList}
    {reviewWords}
    onback={() => {}}
    game={{ ...game, look: themed ? custom.look : null, released: release, signedIn: true }}
    {soon}
    {now}
    handle="pixelfern"
    following={state === "news"}
    updates={state === "news"}
    reposted={state === "news"}
    wishlisted={state === "own" || state === "wished" || state === "outnow"}
    own={state === "own"}
    staff={state === "staff"}
  >
    {#snippet feedback()}
      {#if state === "unwished"}<Toast stays kind="undo" message={copy.removed} />
      {:else if state === "wished"}<Toast stays message={copy.wishlist(game.name)} />
      {:else if state === "wishfail" || state === "followfail"}<Toast stays kind="failed" message={copy.failed} />
      {:else if state === "news"}<Toast stays message={copy.updates(game.name)} />
      {:else if state === "newsoff"}<Toast stays kind="undo" message={copy.stopped(game.name)} />{/if}
    {/snippet}
  </GamePageScreen>
{/snippet}
<Story asChild name="Game actions ruken.head">{@render actions("head")}</Story>
<Story asChild name="Game actions ruken.head Wada">{@render actions("head", true)}</Story>
<Story asChild name="Game actions follow failed">{@render actions("followfail")}</Story>
<Story asChild name="Game actions soon.own">{@render actions("own")}</Story>
<Story asChild name="Game actions soon.staff">{@render actions("staff")}</Story>
<Story asChild name="Game actions soon">{@render actions("soon")}</Story>
<Story asChild name="Game actions soon Wada">{@render actions("soon", true)}</Story>
<Story asChild name="Game actions soon.wished">{@render actions("wished")}</Story>
<Story asChild name="Game actions soon.wished Wada">{@render actions("wished", true)}</Story>
<Story asChild name="Game actions soon.unwished">{@render actions("unwished")}</Story>
<Story asChild name="Game actions soon.unwished Wada">{@render actions("unwished", true)}</Story>
<Story asChild name="Game actions soon.wishfail">{@render actions("wishfail")}</Story>
<Story asChild name="Game actions soon.wishfail Wada">{@render actions("wishfail", true)}</Story>
<Story asChild name="Game actions soon.today">{@render actions("today")}</Story>
<Story asChild name="Game actions soon.today Wada">{@render actions("today", true)}</Story>
<Story asChild name="Game actions ruken.outnow">{@render actions("outnow")}</Story>
<Story asChild name="Game actions ruken.outnow Wada">{@render actions("outnow", true)}</Story>
<Story asChild name="Game actions ruken.news">{@render actions("news")}</Story>
<Story asChild name="Game actions ruken.news Wada">{@render actions("news", true)}</Story>
<Story asChild name="Game actions ruken.newsoff">{@render actions("newsoff")}</Story>
<Story asChild name="Game actions ruken.newsoff Wada">{@render actions("newsoff", true)}</Story>

{#snippet report(themed: boolean, initial: "rest" | "sending" | "failed" | "thanks" = "rest", saved = false)}
  <PageColours look={themed ? custom.look : null}>
    <div data-themed={themed} style="min-height:100dvh; background:var(--pg-bg)">
      {#await loadPostReport() then PostReport}
        <PostReport
          kind={saved ? "answer" : "review"}
          id="sample"
          {initial}
          onclose={() => {}}
          onlanguage={() => {}}
          existing={saved ? { reason: "scam", note: null } : undefined}
        >
          {#snippet what()}<b>Orbit Hop</b>{/snippet}
        </PostReport>
      {/await}
    </div>
  </PageColours>
{/snippet}
<Story asChild name="PostReport">{@render report(false)}</Story>
<Story asChild name="PostReport Wada">{@render report(true)}</Story>
<Story asChild name="PostReport sending">{@render report(false, "sending")}</Story>
<Story asChild name="PostReport failed">{@render report(false, "failed")}</Story>
<Story asChild name="PostReport thanks Wada">{@render report(true, "thanks")}</Story>
<Story asChild name="PostReport saved answer Wada">{@render report(true, "rest", true)}</Story>
<Story asChild name="VersionPick"><VersionPick game={picks} onclose={() => {}} onpick={() => {}} /></Story>
<Story asChild name="VersionPick picked">
  <VersionPick game={{ ...picks, age: "age_18" }} picked="uncensored" onclose={() => {}} onpick={() => {}} />
</Story>
<Story asChild name="VersionPick many">
  <VersionPick
    game={{
      ...picks,
      versions: Array.from({ length: 20 }, (_, at) => ({
        code: "v" + String(at),
        name: "Version from the year " + String(2000 + at),
        line: "Thunderstorm".repeat(5),
      })),
    }}
    onclose={() => {}}
    onpick={() => {}}
  />
</Story>
