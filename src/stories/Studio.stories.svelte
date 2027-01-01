<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import photo from "./clips/ladder/maker-photo.jpg";
  import upright from "./clips/ladder/tall/poster.jpg";
  import wide from "./clips/ladder/wide/poster.jpg";
  import {
    CheckList,
    MachineReport,
    FixList,
    AcceptedScreen,
    GameHome,
    GameLooks,
    ReviewsRoom,
    TalksRoom,
    GamePageRoom,
    UpdatePost,
    ClipsRoom,
    NumbersRoom,
    MakerDeal,
    OkChange,
    QuestionScreen,
    StudioInbox,
    StudioHome,
    YourGames,
  } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Adding a game" });
  const visit = () => undefined;
  const maker = { name: "Pixel Fern", handle: "pixelfern" };
  const initial = {
    name: "Moss Runner",
    slug: "moss-runner",
    oneLine: "Jump, grab the coins, dodge the purple things.",
    kind: ["jumping", "cute"],
    playerModes: ["alone"],
    controls: ["gamepad", "touch"],
    playsOffline: true,
  };
  const projects = [{ fullName: "pixelfern/moss-runner", defaultBranch: "main" }];
  const game = {
    ...initial,
    poster: wide,
    state: "live",
    everLive: true,
    sent: false,
    soon: null,
    parts: [],
    other: false,
  };
  const room = { slug: game.slug, name: game.name };
  const date = new Date("2026-12-17T12:00Z");
  const inbox = {
    studio: maker.name,
    asOf: date.toISOString(),
    next: null,
    notices: [],
    rows: [
      {
        id: "a",
        player: "Ava",
        photo: null,
        game: game.name,
        at: "2026-12-17T11:00Z",
        quote: "My save is missing after the update.",
      },
      { id: "b", player: "Sam", photo: null, game: "Frog Inn", at: "2026-12-17T10:00Z", quote: null },
    ],
  };
  const notices = (
    ["message_report_taken_down", "message_report_left_up", "appeal_changed", "appeal_kept"] as const
  ).map((kind, i) => ({ id: kind, kind, at: new Date(+date - (i + 1) * 5_000_000).toISOString(), fresh: i < 2 }));
  const checked = { kind: "listing" as const, at: notices[0]!.at, fresh: true, game: game.name, slug: game.slug };
  const listings = [
    { ...checked, id: "passed", name: "Moss Pass", opens: "store/" + "a".repeat(24), accepted: true, why: null },
    {
      ...checked,
      id: "back",
      name: "Dry feet",
      opens: "achievements/" + "b".repeat(24),
      accepted: false,
      fresh: false,
      why: "Your words don't say how to earn it. Say what a player has to do. Say which level it is in.",
    },
  ];
  const paid = {
    kind: "money" as const,
    line: null,
    needs: null,
    icon: "coin" as const,
    face: null,
    photo: null,
    href: "/studio/money",
    at: "2026-12-17T09:00:00.000Z",
    fresh: true,
  };
  const creatorMoney = [
    {
      ...paid,
      id: "pool:ask",
      href: "/studio/money/creators/ask",
      title: "Pixel Fern wants to change the creator pool",
      line: "Everyone has to say yes",
      needs: "Look at it",
      face: "Pixel Fern",
    },
    {
      ...paid,
      id: "earned:month",
      href: "/studio/creator/earned/2026-11",
      title: "Your creator pay for November",
      line: "$19.07",
    },
  ];
  const money = [
    {
      ...paid,
      id: "shares",
      title: "Mia Vandenberghe-Okonkwo-Lee wants to change shares",
      line: "Everyone has to say yes",
      needs: "Look at it",
      face: "Mia",
    },
    {
      ...paid,
      id: "no",
      title: "Your bank said no",
      line: "Your $412.50 is safe with us. Fix it, and it goes on the next payday you can be paid on.",
      needs: "Fix it",
      icon: "info" as const,
    },
    {
      ...paid,
      id: "answer",
      title: "Ruken answered your money question",
      line: "November statement · Makers' pool · 1,240 hours played",
    },
    {
      ...paid,
      id: "changed",
      title: "Where we pay you changed",
      line: "Now the bank ending 6789. Not you? Change your password now, then check where your money goes.",
      icon: "info" as const,
    },
    {
      ...paid,
      id: "paid",
      title: "We sent you $82.25",
      line: "To your bank, ending 6789. It can take your bank a while to show it.",
      at: "2026-12-15T12:00:00.000Z",
      fresh: false,
    },
    {
      ...paid,
      id: "final",
      title: "Your November statement is final",
      line: "Pixel Fern · $412.50",
      at: "2026-12-10T12:00:00.000Z",
      fresh: false,
    },
  ];
  const few = "Fewer than 10";
  const figures = {
    state: "ready" as const,
    period: "7d" as const,
    showsPlayerCount: true,
    peoplePlayed: 1240,
    newPlayers: 810,
    cameBack: 430,
    timePerPlayerMs: 900000,
    newWishlists: 90,
    retention: { nextDay: 38, afterWeek: 21, afterMonth: 9 },
    change: { peoplePlayed: 18, newPlayers: 22, cameBack: null, timePerPlayerMs: 120000, newWishlists: 4 },
    daily: [110, 140, 170, 150, 180, 250, 200].map((people, i) => ({ day: "2027-02-0" + (i + 1), people })),
  };
  const deeper = {
    ...figures,
    alike: 30,
    deeper: {
      since: null,
      feed: { shown: 18_400, watched: 9_900, played: 1_610, stayed: 1_050, ofWatched: 16, ofPlayed: 65 },
      clips: [
        { shape: "upright" as const, n: 1, poster: upright, shown: 8200, tapped: 12, best: true },
        { shape: "upright" as const, n: 2, poster: upright, shown: 6100, tapped: 8, best: false },
        { shape: "wide" as const, n: 1, poster: wide, shown: 4100, tapped: 5, best: false },
      ],
      sources: [
        { key: "feed", share: 71 },
        { key: "maker_page", share: 14 },
        { key: "friend", share: 11 },
        { key: "search", share: 4 },
      ],
      devices: [
        { key: "phone", share: 64 },
        { key: "computer", share: 27 },
        { key: "tablet", share: 9 },
      ],
      places: [
        { key: "US", share: 41 },
        { key: "MX", share: 14 },
        { key: "GB", share: 9 },
        { key: "BR", share: 7 },
        { key: "other", share: 29 },
      ],
    },
  };
  const socialPost = { id: "abc", name: "Sam", madeAt: date, changedAt: date, hidden: false as const, mine: false };
  const review = {
    ...socialPost,
    stars: 4,
    words: "I love the windy cliffs. Could you add an easy mode?",
    photo: null,
    yes: 0,
    no: 0,
    voted: null,
    showsPlayed: true,
    playedSeconds: 900,
    fromPlaytest: false,
    tellAFriend: true,
  };
  const answer = { ...socialPost, name: maker.name, words: "Thanks Sam! An easy mode is coming soon." };
  const answered = { ...review, answer };
  const fresh = { ...review, answer: null };
  const talk = {
    ...socialPost,
    title: "Ideas for level 7",
    body: null,
    replyCount: 12,
    lastReplyAt: date,
    likeCount: 3,
    liked: false,
    writer: { name: "Ava", maker: false },
    pinnedAt: null,
    closedAt: null,
  };
  const answers = {
    ...initial,
    about: "Run through the mossy hills and collect every coin. Each level hides a frog who needs your help.",
    age: "age_12" as const,
    contentNote: "A few mild rude words",
    releasedAt: new Date("2027-01-30T18:00:00Z"),
    repoFullName: projects[0]!.fullName,
    languages: ["en", "es"],
    serverAreas: [],
    goodToKnow: [],
    clips: 3,
    pictures: 3,
    hosts: "",
    copied: true,
    missing: null,
  };
  const studio = { id: "a".repeat(24), role: "edit" as const },
    held = { ...game, parts: ["about" as const, "page_look" as const] },
    who = { about: "Leo", page_look: "Leo" };
  const back = {
    by: "Mia",
    words:
      "Say what the wind does before you say how it feels. And use the new picture of the cliffs, not the old one.",
  };
  const ask = { by: "Leo", at: date, back: null },
    edits = { edits: true, waits: false, ask, who },
    owner = { edits: false, waits: true, ask, who },
    unasked = { ...owner, ask: null },
    returned = { ...edits, ask: { ...ask, back } };
  const row = { id: "ask", by: "Leo", photo, slug: game.slug, game: game.name, first: false, award: null, back: null };
  const unready = { ...game, state: "draft", everLive: false },
    sentBack = { ...game, state: "sent_back", everLive: false };
  const nothing = { clips: [], pictures: [], posts: [], banner: null, look: null };
  const looked = {
    now: { colours: ["var(--felt)", "var(--felt-raised)", "var(--chalk)", "var(--pay-light)"], font: "young" as const },
    next: { colours: ["var(--sage)", "var(--felt-deep)", "var(--chalk)", "var(--wrong)"], font: "bold" as const },
  };
  const change = {
    visit,
    game: { ...game, parts: ["name" as const, "about" as const, "facts" as const] },
    asked: owner,
    seen: null,
    before: answers,
    after: {
      ...answers,
      about: answers.about + " New: the windy cliffs, seven levels high above the hills.",
      name: "Moss Runner 2",
      controls: ["touch"],
    },
    media: {
      ...nothing,
      pictures: [
        { src: wide, alt: "The windy cliffs", was: null },
        { src: wide, alt: "", was: { src: wide, alt: "The old cliffs" } },
      ],
      look: looked,
    },
  };
  const everything = {
    ...change,
    newFiles: true,
    media: {
      ...change.media,
      banner: { now: wide, next: wide },
      clips: [
        { shape: "upright", poster: upright, video: "", was: null },
        { shape: "wide", poster: null, video: null, was: { poster: wide, video: "" } },
      ],
      posts: [
        {
          id: "a",
          title: "The windy cliffs",
          body: "A new level high on the cliffs.",
          picture: null,
          was: { title: "Cliffs", body: "A new level.", picture: wide },
          tells: false,
        },
        { id: "b", title: "Boats", body: "Boats are here.", picture: null, was: null, tells: true },
      ],
    },
  };
  const post = {
    id: "wind",
    title: "The windy cliffs",
    body: "A new level high on the cliffs, with wind that pushes you around. Hold on to your hat!",
    pictureKey: null,
    tellFollowers: true,
    waiting: true,
  };
</script>

<Story asChild name="StudioHome signed out"><StudioHome {visit} count={null} /></Story>
<Story asChild name="StudioHome new member"><StudioHome {visit} count={0} /></Story>
<Story asChild name="StudioHome"><StudioHome {visit} count={3} name={maker.name} /></Story>
<Story asChild name="StudioHome in full">
  <StudioHome
    {visit}
    count={3}
    inboxCount={2}
    name={maker.name}
    picture={wide}
    creator={{
      title: "Creator studio",
      line: "4 fan clips · Twitch linked",
      waiting: { count: 1, words: "waiting for a check" },
    }}
  />
</Story>
<Story asChild name="StudioHome new to both">
  <StudioHome
    {visit}
    count={0}
    creator={{
      title: "Creator studio",
      line: "Post clips of games you love, and show your Twitch or Kick streams.",
      waiting: null,
      post: "Post a fan clip",
      link: "Link your stream",
    }}
  />
</Story>
<Story asChild name="YourGames empty three steps"><YourGames {visit} {...maker} rows={[]} /></Story>
<Story asChild name="YourGames list">
  <YourGames
    {visit}
    {...maker}
    rows={[
      { name: initial.name, slug: initial.slug, mark: "live", next: null, poster: wide, people: 1240 },
      { name: "Frog Inn", slug: "frog-inn", mark: "waiting", next: null, poster: upright, waited: 90_000_000 },
      { name: "Bog Bash", slug: "bog-bash", mark: "sentBack", next: null, poster: wide, fixes: 2 },
      {
        name: "Pond Kart",
        slug: "pond-kart",
        mark: "live",
        next: null,
        soon: new Date("2027-01-30T18:00:00Z"),
        people: null,
      },
      { name: "Reed Race", slug: "reed-race", mark: "off", next: null, poster: wide },
      { name: "Night Lap", slug: "night-lap", mark: "draft", next: "about" },
    ]}
  />
</Story>
<Story asChild name="YourGames in their own studio">
  <YourGames
    {visit}
    {...maker}
    rows={[{ slug: "pond", name: "Pond", mark: "live", next: null }]}
    studio={{ id: null, role: null }}
  />
</Story>
<Story asChild name="YourGames in a studio they own">
  <YourGames {visit} {...maker} rows={[]} studio={{ id: "a".repeat(24), role: "owner" }} />
</Story>
<Story asChild name="YourGames with their studio's rooms">
  <YourGames
    {visit}
    {...maker}
    rows={[{ slug: "pond", name: "Pond", mark: "live", next: null }]}
    studio={{ id: "a".repeat(24), role: "owner" }}
    rooms
  />
</Story>
<Story asChild name="YourGames with rooms of their own">
  <YourGames
    {visit}
    {...maker}
    rows={[{ slug: "pond", name: "Pond", mark: "live", next: null }]}
    studio={{ id: null, role: null }}
    rooms
  />
</Story>
<Story asChild name="YourGames with a game to move">
  <YourGames
    {visit}
    {...maker}
    moves
    rows={[{ slug: "pond", name: "Pond", mark: "live", next: null }]}
    studio={{ id: null, role: null }}
  />
</Story>
<Story asChild name="YourGames with a game that just moved in">
  <YourGames
    {visit}
    {...maker}
    moves
    moved
    rows={[{ slug: "pond", name: "Pond", mark: "live", next: null }]}
    studio={{ id: "a".repeat(24), role: "owner" }}
  />
</Story>
<Story asChild name="YourGames where they see numbers">
  <YourGames
    {visit}
    {...maker}
    rows={[{ slug: "pond", name: "Pond", mark: "live", next: null }]}
    studio={{ id: "a".repeat(24), role: "numbers" }}
  />
</Story>
<Story asChild name="YourGames where they see numbers and no game is">
  <YourGames {visit} {...maker} rows={[]} studio={{ id: "a".repeat(24), role: "numbers" }} />
</Story>
<Story asChild name="YourGames where they can edit">
  <YourGames
    {visit}
    {...maker}
    rows={[
      { slug: "pond", name: "Pond", mark: "live", next: null },
      { slug: "fog", name: "Fog", mark: "draft", next: "files" },
      { slug: "reed", name: "Reed", mark: "held", next: null, waited: 90_000_000 },
    ]}
    {studio}
    asks={[{ ...row, back }]}
  />
</Story>
<Story asChild name="YourGames where they can edit and no game is">
  <YourGames {visit} {...maker} rows={[]} {studio} />
</Story>
<Story asChild name="YourGames with changes to say yes to">
  <YourGames
    {visit}
    {...maker}
    sent
    rows={[{ slug: "pond", name: "Pond", mark: "live", next: null }]}
    studio={{ ...studio, role: "owner" }}
    asks={[
      row,
      { ...row, id: "award", award: { id: "b", name: "Dry feet" } },
      { ...row, id: "first", by: null, first: true, game: "Frog Inn" },
    ]}
  />
</Story>
<Story asChild name="okchange"><OkChange {...change} /></Story>
<Story asChild name="okchange with everything there can be">
  <OkChange {...everything} asked={{ ...owner, ask: { ...ask, by: null }, who: {} }} agreed={false} />
</Story>
<Story asChild name="okchange for a game that was never out">
  <OkChange {...change} game={unready} media={{ ...nothing, pictures: change.media.pictures }} />
</Story>
<Story asChild name="okchange that changed since">
  <OkChange {...change} sample={{ problem: "It changed while you were looking. Look at it again." }} />
</Story>
<Story asChild name="okchange that nobody asked about"><OkChange {...change} asked={unasked} /></Story>
<Story asChild name="okchange in a game that was sent back">
  <OkChange {...change} asked={unasked} unfixed look="open" />
</Story>
<Story asChild name="backp"><OkChange {...change} sample={{ back: back.words }} /></Story>
<Story asChild name="backp for someone who left">
  <OkChange {...change} asked={{ ...owner, ask: { ...ask, by: null }, who: {} }} sample={{ back: "" }} />
</Story>
<Story asChild name="okchange sent back"><OkChange {...change} sample={{ sent: true }} /></Story>
<Story asChild name="live for someone who can edit">
  <GameHome
    game={held}
    asked={{ ...edits, ask: null }}
    store={{ selling: 3, waiting: 1, closed: null }}
    awards={{ live: 12, waiting: 2 }}
    reviews={{ mean: 4.6, count: 48, fresh: 3 }}
  />
</Story>
<Story asChild name="live waiting for an Owner"><GameHome game={held} asked={edits} /></Story>
<Story asChild name="live sent back by an Owner"><GameHome game={held} asked={returned} /></Story>
<Story asChild name="live with changes for an Owner to look at"><GameHome game={held} asked={owner} /></Story>
<Story asChild name="live with changes nobody asked about"><GameHome game={held} asked={unasked} /></Story>
<Story asChild name="off with changes for an Owner to look at">
  <GameHome game={{ ...game, state: "taken_off" }} asked={unasked} />
</Story>
<Story asChild name="live while Ruken checks what someone changed">
  <GameHome game={{ ...held, sent: true }} asked={{ ...edits, ask: null }} />
</Story>
<Story asChild name="r-page for someone who can edit">
  <GamePageRoom game={{ ...held, parts: ["about", "files"] }} asked={edits} {answers} posts={[post]} />
</Story>
<Story asChild name="check for someone who can edit">
  <CheckList
    game={unready}
    asked={{ ...edits, ask: null }}
    {answers}
    agreed={false}
    acceptance="12% of games get in."
    report="clean"
  />
</Story>
<Story asChild name="check that waits for an Owner">
  <CheckList game={unready} asked={edits} {answers} agreed acceptance="12% of games get in." report="clean" />
</Story>
<Story asChild name="check that needs its files from an Owner">
  <CheckList
    game={unready}
    asked={returned}
    answers={{ ...answers, missing: "files" }}
    agreed
    acceptance="12% of games get in."
    report={null}
  />
</Story>
<Story asChild name="check for an Owner who was asked">
  <CheckList game={unready} asked={owner} {answers} agreed acceptance="12% of games get in." report="clean" />
</Story>
<Story asChild name="sentback for someone who can edit">
  <FixList
    game={sentBack}
    asked={{ ...edits, ask: null }}
    fixes={[
      { part: "about", reason: "Tell us what players do in the game.", fixed: true },
      { part: "files", reason: "The game stops after level 2.", fixed: true },
    ]}
  />
</Story>
<Story asChild name="sentback with changes for an Owner to look at">
  <FixList
    game={sentBack}
    asked={unasked}
    look="open"
    fixes={[{ part: "about", reason: "Tell us what players do in the game.", fixed: false }]}
  />
</Story>
<Story asChild name="sentback for an Owner who was asked">
  <FixList
    game={sentBack}
    asked={owner}
    fixes={[{ part: "about", reason: "Tell us what players do in the game.", fixed: true }]}
  />
</Story>
<Story asChild name="StudioHome in a studio">
  <StudioHome {visit} count={0} name="Pixel Fern" studios="Your studios" />
</Story>
<Story asChild name="StudioHome where they see numbers">
  <StudioHome {visit} count={3} name="Pixel Fern" studios="Your studios" looks />
</Story>
<Story asChild name="q-maker"><YourGames {visit} {...maker} rows={[]} first /></Story>
<Story asChild name="MakerDeal"><MakerDeal slug={initial.slug} /></Story>
<Story asChild name="q-name"><QuestionScreen {visit} question="name" {initial} /></Story>
<Story asChild name="q-line"><QuestionScreen {visit} question="line" {initial} /></Story>
<Story asChild name="q-files"><QuestionScreen {visit} question="files" {initial} /></Story>
<Story asChild name="q-files something else">
  <QuestionScreen {visit} question="files" initial={{ ...initial, madeWith: "other" }} {projects} />
</Story>
<Story asChild name="q-files connected">
  <QuestionScreen {visit} question="files" initial={{ ...initial, madeWith: "godot" }} {projects} />
</Story>
<Story asChild name="q-clips"><QuestionScreen {visit} question="clips" initial={{ name: initial.name }} /></Story>
<Story asChild name="q-about"><QuestionScreen {visit} question="about" {initial} /></Story>
<Story asChild name="q-kind"><QuestionScreen {visit} question="kind" {initial} /></Story>
<Story asChild name="q-facts"><QuestionScreen {visit} question="facts" {initial} /></Story>
<Story asChild name="q-facts onechange">
  <QuestionScreen {visit} question="facts" initial={{ ...initial, draft: false }} onechange />
</Story>
<Story asChild name="q-whats-in">
  <QuestionScreen {visit} question="whats-in" initial={{ ...initial, contentAnswers: { language: "mild" } }} />
</Story>
<Story asChild name="q-when">
  <QuestionScreen {visit} question="when" today="2027-01-01" initial={{ ...initial, release: "2027-01-30T12:00" }} />
</Story>
<Story asChild name="Throw this draft away"><QuestionScreen {visit} question="line" {initial} confirm /></Story>
<Story asChild name="check">
  <CheckList
    game={{ ...game, state: "draft", everLive: false }}
    {answers}
    agreed
    acceptance="12% of games get in."
    report="clean"
  />
</Story>
<Story asChild name="check that asks whose game it is">
  <CheckList
    game={{ ...game, state: "draft", everLive: false, asksMine: true }}
    {answers}
    agreed
    acceptance="12% of games get in."
    report="clean"
  />
</Story>
<Story asChild name="s-okchange that asks whose game it is">
  <OkChange {...everything} game={{ ...everything.game, state: "draft", asksMine: true }} />
</Story>
<Story asChild name="autocheck">
  <MachineReport {game} report={{ fileCount: 25, totalBytes: 34000000, unlistedHosts: ["api.mossrunner.dev"] }} />
</Story>
<Story asChild name="sentback">
  <FixList
    game={{ ...game, state: "sent_back", everLive: false }}
    fixes={[
      {
        part: "upright_video",
        reason: "The clip shows a title screen for 20 seconds. Show the game being played.",
        fixed: false,
      },
      { part: "about", reason: "Tell us what players do in the game.", fixed: false },
    ]}
  />
</Story>
<Story asChild name="sentback by our AI">
  <FixList
    byAi
    look="open"
    game={{ ...game, state: "sent_back", everLive: false }}
    fixes={[
      {
        part: "files",
        reason: "Games on Ruken can't have ads. Take them out, then send it again.",
        fixed: false,
      },
    ]}
  />
</Story>
<Story asChild name="sentback can ask">
  <FixList
    game={{ ...game, state: "sent_back", everLive: false }}
    look="open"
    fixes={[{ part: "about", reason: "Tell us what players do in the game.", fixed: false }]}
  />
</Story>
<Story asChild name="waiting asked">
  <GameHome
    game={{ ...game, state: "waiting", everLive: false }}
    waiting="We're looking at it. Come back here to see when it's live."
    look="asked"
  />
</Story>
<Story asChild name="waiting asked after our AI">
  <GameHome
    byAi
    game={{ ...game, state: "waiting", everLive: false }}
    waiting="We're looking at it. Come back here to see when it's live."
    look="asked"
  />
</Story>
<Story asChild name="down can ask">
  <GameHome game={{ ...game, state: "taken_down" }} reason="It copies another game's art." look="open" />
</Story>
<Story asChild name="down kept">
  <GameHome game={{ ...game, state: "taken_down" }} reason="It copies another game's art." look="kept" />
</Story>
<Story asChild name="golive"><AcceptedScreen {game} count={8} sample /></Story>
<Story asChild name="live">
  <GameHome
    {game}
    store={{ selling: 3, waiting: 1, closed: null }}
    awards={{ live: 12, waiting: 2 }}
    played={1240}
    reviews={{ mean: 4.6, count: 38, fresh: 3 }}
    talks={{ count: 12, fresh: 1 }}
  />
</Story>
<Story asChild name="live with little yet">
  <GameHome {game} played={null} reviews={{ mean: null, count: 1, fresh: 0 }} talks={{ count: 0, fresh: 0 }} />
</Story>
<Story asChild name="live with files to try"><GameHome {game} trying /></Story>
<Story asChild name="live for someone who sees numbers"><GameLooks {game} /></Story>
<Story asChild name="waiting for someone who sees numbers"><GameLooks game={{ ...game, state: "waiting" }} /></Story>
<Story asChild name="live with asks to playtest"><GameHome {game} askers={3} /></Story>
<Story asChild name="live after its playtest"><GameHome {game} testing={false} /></Story>
<Story asChild name="live playing now off"><GameHome {game} pulse="off" /></Story>
<Story asChild name="live fans"><GameHome {game} fans={{ kind: "both", on: true, count: 12 }} pulse="off" /></Story>
<Story asChild name="live fans off">
  <GameHome {game} fans={{ kind: "both", on: false, count: 12 }} pulse={310} />
</Story>
<Story asChild name="live fans question">
  <GameHome {game} fans={{ kind: "both", on: true, count: 12 }} fanQuestion pulse="off" />
</Story>
<Story asChild name="live clips alone"><GameHome {game} fans={{ kind: "clips", on: true, count: 0 }} /></Story>
<Story asChild name="live playing now on"><GameHome {game} pulse={310} /></Story>
<Story asChild name="live playing now with few"><GameHome {game} pulse="few" /></Story>
<Story asChild name="live playing now not counted"><GameHome {game} pulse={null} /></Story>
<Story asChild name="r-page"><GamePageRoom game={{ ...game, parts: ["about"] }} {answers} posts={[post]} /></Story>
<Story asChild name="r-post"><UpdatePost {game} studio={maker.name} post={null} pictures={[]} /></Story>
<Story asChild name="r-post telling followers">
  <UpdatePost
    {game}
    studio={maker.name}
    {post}
    pictures={[
      { key: "moss", src: wide },
      { key: "hill", src: upright },
    ]}
  />
</Story>
<Story asChild name="clips"><ClipsRoom {game} hint sample={{ upright, wide, pictures: wide }} /></Story>
<Story asChild name="r-numbers"><NumbersRoom {game} {figures} /></Story>
<Story asChild name="r-numbers deeper">
  <NumbersRoom {game} figures={deeper} earned={{ cents: 20_588, change: 31 }} />
</Story>
<Story asChild name="r-numbers deeper with few">
  <NumbersRoom
    {game}
    figures={{
      ...deeper,
      alike: null,
      deeper: {
        since: "2026-12-20",
        feed: { shown: 41, watched: 22, played: few, stayed: few, ofWatched: null, ofPlayed: null },
        clips: [
          { shape: "upright", n: 1, poster: upright, shown: 41, tapped: null, best: false },
          { shape: "wide", n: 1, poster: wide, shown: few, tapped: null, best: false },
        ],
        sources: [
          { key: "feed", share: 100 },
          { key: "search", share: few },
        ],
        devices: [{ key: "phone", share: few }],
        places: [{ key: "other", share: few }],
      },
    }}
  />
</Story>
<Story asChild name="r-numbers deeper with nothing yet">
  <NumbersRoom
    {game}
    figures={{
      ...deeper,
      deeper: {
        since: null,
        feed: { shown: few, watched: few, played: few, stayed: few, ofWatched: null, ofPlayed: null },
        clips: [],
        sources: [],
        devices: [],
        places: [],
      },
    }}
  />
</Story>
<Story asChild name="r-numbers 12 months">
  <NumbersRoom
    {game}
    figures={{
      ...deeper,
      period: "12m",
      daily: Array.from({ length: 366 }, (_, i) => ({
        day: new Date(Date.UTC(2025, 11, 21 + i)).toISOString().slice(0, 10),
        people: i % 9 ? 60 + ((i * 37) % 191) : few,
      })),
    }}
  />
</Story>
<Story asChild name="r-numbers no numbers yet">
  <NumbersRoom {game} figures={{ state: "empty", period: "7d", showsPlayerCount: false }} />
</Story>
<Story asChild name="r-numbers spreadsheet ready"><NumbersRoom {game} figures={deeper} sample="saved" /></Story>
<Story asChild name="r-numbers spreadsheet failed"><NumbersRoom {game} figures={deeper} sample="failed" /></Story>
<Story asChild name="r-numbers with what they earned">
  <NumbersRoom {game} {figures} earned={{ cents: 20_588, change: 31 }} />
</Story>
<Story asChild name="r-numbers with more given back than earned">
  <NumbersRoom {game} {figures} earned={{ cents: -1_234_567, change: null }} />
</Story>
<Story asChild name="r-numbers what they earned didn't load"><NumbersRoom {game} {figures} earned="failed" /></Story>
<Story asChild name="r-numbers with money and reviews">
  <NumbersRoom
    {game}
    figures={deeper}
    earned={{ cents: 15_458, change: 31 }}
    scored={{ score: 4.6, before: 4.5, fresh: 14, all: 128 }}
    made={{
      pool: 5130,
      extras: [
        { id: "a", name: "Moss Pass", cents: 9858, sold: 31 },
        { id: "b", name: "Frog Island", cents: 4004, sold: 22 },
        { id: "c", name: "Night Mode", cents: 1596, sold: 14 },
      ],
    }}
  />
</Story>
<Story asChild name="r-numbers with little money and few reviews">
  <NumbersRoom
    {game}
    {figures}
    earned={{ cents: -319, change: null }}
    scored={{ score: null, before: null, fresh: 2, all: 2 }}
    made={{
      pool: null,
      extras: [{ id: "a", name: "Thelongestnameanextracanhaveisfortyletter", cents: -319, sold: 0 }],
    }}
  />
</Story>
<Story asChild name="r-numbers money and reviews didn't load">
  <NumbersRoom {game} {figures} earned="failed" made="failed" scored="failed" />
</Story>
<Story asChild name="r-numbers with what the game reported">
  <NumbersRoom
    {game}
    {figures}
    reported={{
      most: { name: "Coin Keeper", percent: 64 },
      rarest: { name: "Moon Jump", percent: 2 },
      stats: [
        { id: "time", name: "Best time", lowerIsBetter: true, stopped: false, people: 1100, middle: 2155 },
        { id: "score", name: "Coins", lowerIsBetter: false, stopped: true, people: 640, middle: 48 },
      ],
      events: [
        { id: "done", name: "Level 3 done", stopped: false, people: 512, times: 1890 },
        { id: "boat", name: "Took the boat", stopped: true, people: 30, times: 40 },
      ],
    }}
  />
</Story>
<Story asChild name="r-numbers small groups">
  <NumbersRoom
    {game}
    {figures}
    reported={{
      most: { name: "The Keeper of Every Single Coin There Is", percent: null },
      rarest: few,
      stats: [
        {
          id: "time",
          name: "Thelongestnameastatcanhaveisfortyletters",
          lowerIsBetter: true,
          stopped: false,
          people: few,
          middle: null,
        },
      ],
      events: [
        { id: "done", name: "Level 3 done", stopped: false, people: few, times: null },
        { id: "boat", name: "Took the boat", stopped: true, people: few, times: null },
      ],
    }}
  />
</Story>
<Story asChild name="r-numbers reports didn't load"><NumbersRoom {game} {figures} reported="failed" /></Story>
<Story asChild name="r-numbers nothing reported yet">
  <NumbersRoom {game} {figures} reported={{ most: null, rarest: null, stats: [], events: [] }} />
</Story>
<Story asChild name="takeoffp"><GameHome {game} confirm="take-off" /></Story>
<Story asChild name="throwq"><GameHome game={{ ...game, state: "taken_off" }} confirm="throw-away" /></Story>
<Story asChild name="ReviewsRoom ready"><ReviewsRoom {...room} reviews={[fresh]} /></Story>
<Story asChild name="ReviewsRoom empty"><ReviewsRoom {...room} reviews={[]} /></Story>
<Story asChild name="ReviewsRoom answering"><ReviewsRoom {...room} reviews={[fresh]} initial={fresh} /></Story>
<Story asChild name="ReviewsRoom changing"><ReviewsRoom {...room} reviews={[answered]} initial={answered} /></Story>
<Story asChild name="ReviewsRoom failed"><ReviewsRoom {...room} reviews={[fresh]} initial={fresh} failed /></Story>
<Story asChild name="ReviewsRoom taken down">
  <ReviewsRoom {...room} reviews={[{ ...review, answer: { ...answer, hidden: "down" } }]} />
</Story>
<Story asChild name="ReviewsRoom being checked">
  <ReviewsRoom {...room} reviews={[{ ...review, answer: { ...answer, hidden: "checking", words: "" } }]} />
</Story>
<Story asChild name="TalksRoom ready"><TalksRoom {...room} talks={[talk]} /></Story>
<Story asChild name="TalksRoom empty"><TalksRoom {...room} talks={[]} /></Story>
<Story asChild name="TalksRoom pinned"><TalksRoom {...room} talks={[{ ...talk, pinnedAt: date }]} /></Story>
<Story asChild name="TalksRoom closed"><TalksRoom {...room} talks={[{ ...talk, closedAt: date }]} /></Story>
<Story asChild name="TalksRoom failed"><TalksRoom {...room} talks={[talk]} failed={talk.id} /></Story>

<Story asChild name="StudioHome inbox"><StudioHome {visit} count={3} inboxCount={2} name={maker.name} /></Story>
<Story asChild name="StudioInbox ready"><StudioInbox {inbox} show="everything" /></Story>
<Story asChild name="StudioInbox what Ruken decided">
  <StudioInbox inbox={{ ...inbox, notices }} show="everything" />
</Story>
<Story asChild name="StudioInbox only what Ruken decided">
  <StudioInbox inbox={{ ...inbox, notices, rows: [] }} show="news" />
</Story>
<Story asChild name="StudioInbox an extra passed and an achievement came back">
  <StudioInbox inbox={{ ...inbox, notices: [...listings, notices[2]!] }} show="everything" />
</Story>
<Story asChild name="StudioInbox someone joined the team">
  <StudioInbox
    inbox={{ ...inbox, notices: [{ ...notices[0]!, id: "leo", kind: "joined", title: "Leo joined the team" }] }}
    show="everything"
  />
</Story>
<Story asChild name="StudioInbox what an Owner is asked">
  <StudioInbox
    {inbox}
    money={[
      {
        ...paid,
        id: "ask:a",
        title: "Leo changed Moss Runner's page",
        line: "Needs an Owner's OK before we check it",
        needs: "Look at it",
        face: "Leo",
        photo,
        href: "/make/moss-runner/ok",
      },
    ]}
    show="everything"
  />
</Story>
<Story asChild name="StudioInbox news it has no words for">
  <StudioInbox
    inbox={{
      ...inbox,
      notices: [
        ...["new_kind", "constructor"].map(kind => ({ ...notices[0]!, id: kind, kind: kind as "appeal_kept" })),
        notices[2]!,
      ],
    }}
    show="everything"
  />
</Story>
<Story asChild name="StudioInbox creator money">
  <StudioInbox inbox={{ ...inbox, rows: [] }} money={creatorMoney} show="everything" />
</Story>
<Story asChild name="StudioInbox money">
  <StudioInbox inbox={{ ...inbox, notices: [notices[2]!] }} {money} show="everything" />
</Story>
<Story asChild name="StudioInbox only money that waits">
  <StudioInbox inbox={{ ...inbox, rows: [] }} money={money.slice(0, 2)} show="needs" />
</Story>
<Story asChild name="StudioInbox money didn't load"><StudioInbox {inbox} moneyFailed show="everything" /></Story>
<Story asChild name="StudioInbox some money didn't load and there is more">
  <StudioInbox inbox={{ ...inbox, next: "more" }} money={money.slice(0, 2)} moneyFailed show="everything" />
</Story>
<Story asChild name="StudioInbox empty"><StudioInbox inbox={{ ...inbox, rows: [] }} show="everything" /></Story>
<Story asChild name="StudioInbox nomatch"><StudioInbox inbox={{ ...inbox, rows: [] }} show="needs" /></Story>
<Story asChild name="StudioInbox failed"><StudioInbox inbox={null} show="everything" /></Story>
