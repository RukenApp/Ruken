<script module lang="ts">
  import photo from "./clips/ladder/maker-photo.jpg";
  import { defineMeta } from "@storybook/sveltekit";
  import {
    Desk,
    StaffShell,
    type AskAiSample,
    type DeskView,
    type Shell,
    PostCase,
    PostGone,
    type ReportedPost,
    ToCheck,
    CaseScreen,
    LanguagesCase,
    ListingCase,
    type Languages,
    type Listing,
    ReportsList,
    ReportCase,
    PageCase,
    type ReportedPage,
    type ReportQueue,
    type Queue,
    type Review,
    type Reported,
  } from "../features/staff/staff.browser.ts";
  import wide from "./clips/wide.mp4";
  import poster from "./clips/ladder/wide/poster.jpg";
  import shot from "../../tests/support/sample-game/0.jpg";
  const { Story } = defineMeta({ title: "Staff" });
  const queue: Queue = {
    now: Date.parse("2026-12-17T18:00Z"),
    week: { day: "2026-12-18", taken: 6, seats: 10 },
    waiting: [
      {
        game: "hop-lab",
        name: "Hop Lab",
        maker: "Pixel Fern",
        kind: "game",
        flagged: true,
        since: "2026-12-15T18:00Z",
      },
      {
        game: "soup-day",
        name: "Soup Day",
        maker: "Frog Friends",
        kind: "back",
        flagged: false,
        since: "2026-12-17T11:00Z",
      },
      {
        game: "rain-cats",
        name: "Rain Cats",
        maker: "Mia",
        kind: "update",
        flagged: false,
        since: "2026-12-17T17:30Z",
      },
    ],
    listings: [
      {
        id: "s".repeat(24),
        kind: "extra",
        name: "Sky levels",
        change: false,
        version: 1,
        game: { slug: "frog-hop", name: "Frog Hop" },
        maker: "Pixel Fern",
        since: "2026-12-16T18:00Z",
      },
      {
        id: "d".repeat(24),
        kind: "achievement",
        name: "Dry feet",
        change: true,
        version: 2,
        game: { slug: "frog-hop", name: "Frog Hop" },
        maker: "Pixel Fern",
        since: "2026-12-17T16:00Z",
      },
      {
        id: "l".repeat(24),
        kind: "language",
        name: "Arabic (العربية)",
        change: false,
        version: 1,
        game: { slug: "frog-hop", name: "Frog Hop" },
        maker: "Pixel Fern",
        since: "2026-12-17T17:00Z",
      },
    ],
  };
  const listed = {
    id: "s".repeat(24),
    version: 2,
    game: { slug: "frog-hop", name: "Frog Hop" },
    maker: "Pixel Fern",
    plays: "live",
    stop: null,
    own: null,
    played: true,
    off: false,
    lock: null,
    locks: true,
  } as const;
  const clouds = {
    kind: "keep",
    name: "Sky levels",
    says: "Ten levels above the clouds.",
    priceCents: 299,
    picture: shot,
    lastDay: null,
  } as const;
  const extra: Listing = {
    ...listed,
    kind: "extra",
    code: "sky-levels",
    asked: clouds,
    out: null,
    pictures: [{ key: "sky.jpg", src: shot, held: true }],
  };
  const change: Listing = {
    ...extra,
    asked: { ...clouds, priceCents: 499, picture: poster },
    out: clouds,
    pictures: [
      { key: "new.jpg", src: poster, held: true },
      { key: "sky.jpg", src: shot, held: false },
    ],
  };
  const besidePictures: Listing = {
    ...change,
    lock: "yes",
    pictures: [
      { key: "new.jpg", src: poster, held: true, ai: { say: "owner" } },
      { key: "sky.jpg", src: shot, held: false, ai: { say: "fine" } },
    ],
  };
  const samePicture: Listing = {
    ...extra,
    asked: { ...clouds, priceCents: 499 },
    out: clouds,
    lock: "owner",
    pictures: [{ key: "sky.jpg", src: shot, held: false, ai: null }],
  };
  const season: Listing = {
    ...extra,
    code: "season-2-pass",
    stop: "over",
    asked: {
      ...clouds,
      kind: "pass",
      name: "Season 2 pass",
      says: "Every level added this season.",
      lastDay: "2026-12-14",
    },
  };
  const version = {
    ...listed,
    plays: "waiting" as const,
    kind: "edition" as const,
    off: false as const,
    findings: [] as string[],
    code: "uncensored",
    asked: { name: "Uncensored version", says: "More blood and scarier bosses.", age: "18+" },
    out: null,
    pictures: [],
    files: {
      from: "uncensored.zip",
      bytes: 52_000_000,
      flags: [],
      outside: [],
      unlisted: [],
      fresh: true,
      content: "Realistic violence, strong language",
    },
  } satisfies Listing;
  const award: Listing = {
    ...listed,
    kind: "achievement",
    code: "dry-feet",
    asked: { name: "Dry feet", how: "Finish a level and never touch the water.", secret: true },
    out: null,
    pictures: [],
  };
  const arabic: Listing = {
    ...listed,
    kind: "language",
    code: "ar",
    plays: null,
    out: null,
    pictures: [],
    asked: {
      name: "Arabic (العربية)",
      lines: [
        { from: "Hop across the pond.", to: "اقفز عبر البركة.", was: null },
        { from: "Party hats", to: "قبعات الحفلة", was: null },
        {
          from: "Six hats for your frog. They change how it looks, not how it jumps.",
          to: "ست قبعات لضفدعك. تغيّر شكله لا قفزته.",
          was: null,
        },
      ],
    },
  };
  const languages: Languages = {
    game: listed.game,
    maker: listed.maker,
    own: null,
    languages: [
      { id: "l".repeat(24), code: "ar", version: 1, ...arabic.asked } as Languages["languages"][number],
      {
        id: "j".repeat(24),
        code: "ja",
        version: 2,
        name: "Japanese (日本語)",
        lines: [
          { from: "Hop across the pond.", to: "池を飛び越えよう。", was: "池を渡ろう。" },
          { from: "Party hats", to: "パーティー帽子", was: null },
        ],
      },
      {
        id: "r".repeat(24),
        code: "ru",
        version: 1,
        name: "Russian (Русский)",
        lines: [{ from: "Hop across the pond.", to: "Перепрыгните через пруд.", was: null }],
      },
    ],
  };
  const japaneseToo = {
    ...queue.listings[2]!,
    id: "j".repeat(24),
    name: "Japanese (日本語)",
    since: "2026-12-17T17:01Z",
  };
  const view: Review = {
    slug: "hop-lab",
    name: "Hop Lab",
    maker: "Pixel Fern",
    kind: "update",
    admitted: 2,
    version: "sample",
    ai: null,
    asked: null,
    lock: null,
    locks: true,
    store: null,
    waiting: true,
    decision: null,
    own: null,
    rest: null,
    canRemove: true,
    canPlay: true,
    played: true,
    parts: ["name", "one_line", "files", "about", "pictures"],
    rows: [
      { title: "One line", value: "Hop from one lily pad to the next.", before: null },
      { title: "About", value: "Bring the last firefly home before sunrise.", before: "Get home before sunrise." },
      { title: "Kind", value: "Jumping, Cozy", before: null },
      { title: "Good to know", value: "Gamepad, Touch · Just you", before: null },
    ],
    changes: ["About", "Pictures"],
    clips: [{ key: "wide.mp4", src: wide, poster, label: "Wide, for computers", held: false }],
    pictures: [{ key: "one.jpg", src: shot, held: true }],
    updates: [],
    sites: "The maker says: uses no other websites",
    size: "2 files, 1 MB",
    files: [
      { path: "index.html", bytes: 256 },
      { path: "game.js", bytes: 8192 },
    ],
    findings: ["Says it plays without internet, but its files name play.example.com."],
  };
  /** Our AI's word under each clip and picture: fine, not sure, breaks a rule, harm to a child, none yet, and one it wasn't asked about. */
  const besideFiles: Review = {
    ...view,
    lock: "yes",
    clips: [
      { ...view.clips[0]!, ai: { say: "fine" } },
      { ...view.clips[0]!, key: "two.mp4", src: wide + "#two", held: true, ai: { say: "unsure", reason: "other" } },
    ],
    pictures: [
      { key: "one.jpg", src: shot, held: false, ai: { say: "fine" } },
      { key: "two.jpg", src: shot, held: true, ai: { say: "owner" } },
      { key: "three.jpg", src: shot, held: true, ai: null },
      { key: "four.jpg", src: shot, held: false },
      { key: "sky.jpg", src: shot, held: false, extra: "Sky levels", ai: { say: "unsure", reason: "sexual" } },
    ],
    updates: [
      {
        title: "Night pond",
        body: "A new pond, lit by fireflies.",
        picture: { key: "news.jpg", src: shot, ai: { say: "bad", reason: "violence" } },
        held: true,
      },
    ],
  };
  const over = { waiting: false, canRemove: false, canPlay: false };
  const storeOff = { by: "Theo", at: "2026-12-17T16:12Z", why: "Six people say the season pass never unlocks." };
  const selling: Review = {
    ...view,
    waiting: false,
    canRemove: true,
    store: { maker: view.maker, off: null, can: true },
  };
  const reported: Reported = {
    store: null,
    name: "Bog Bash",
    slug: "bog-bash",
    state: "live",
    maker: "Pixel Fern",
    oneLine: "Everyone jumps in the bog.",
    about: "A party game for one pond and up to eight frogs.",
    href: "#bog-bash",
    clips: [{ key: "wide.mp4", src: wide, poster, label: "Wide, for computers", held: false }],
    pictures: [{ key: "one.jpg", src: shot, held: false }],
    version: "sample",
    lock: null,
    locks: true,
    ai: null,
    own: null,
    rest: null,
    canRemove: true,
    reports: [
      { reason: "ads", note: "There's an ad between levels.", changedAt: new Date("2026-12-17T10:00Z") },
      { reason: "broken", note: "The second level doesn't start.", changedAt: new Date("2026-12-16T17:33Z") },
    ],
  };
  const post: ReportedPost = {
    id: "sample",
    kind: "review",
    game: { name: "Hop Lab" },
    writer: "Pebble",
    account: "/staff/accounts/ck12345678901234567890ab",
    stars: 2,
    words: "The new level is way too hard.",
    version: "sample",
    ai: null,
    went: null,
    own: null,
    owner: false,
    locks: true,
    reports: [{ reason: "hateful", note: "Please check this.", at: "2026-12-17T10:00Z" }],
  };
  const review = { ...post };
  const answer = { ...review, kind: "answer" as const, stars: null, words: "Try the next level." };
  const talk = { ...answer, kind: "talk" as const, title: "Any tips?", words: "I keep falling." };
  const page: ReportedPage = {
    pictures: [],
    owner: false,
    account: "/staff/accounts/ck12345678901234567890ab",
    handle: "fastfrog",
    name: "Fast Frog",
    oneLine: "The fastest frog on the pond.",
    photo: shot,
    banner: null,
    listed: true,
    takenDown: false,
    links: [{ title: "Free gems", url: "https://free-gems.example/fast-frog" }],
    version: "sample",
    ai: null,
    own: null,
    reports: [
      { reason: "copied", note: "That's my logo.", changedAt: new Date("2026-12-16T15:00Z") },
      { reason: "scam", note: null, changedAt: new Date("2026-12-15T09:12Z") },
    ],
  };
  const withPictures: ReportedPage = {
    ...page,
    banner: shot,
    pictures: [
      { kind: "photo", key: "photos/0000000000000001.jpg" },
      { kind: "banner", key: "pages/banners/0000000000000001.jpg" },
    ],
  };
  const row = { count: 1, version: "sample", own: null, taken: null, since: "2026-12-17T13:00Z" };
  const reports: ReportQueue = {
    now: queue.now,
    stores: [],
    rows: [
      {
        ...row,
        kind: "game",
        id: "bog-bash",
        title: "Bog Bash",
        about: null,
        count: 14,
        since: "2026-12-15T17:00Z",
        taken: { you: false, name: "Ava" },
      },
      {
        ...row,
        kind: "page",
        id: "fastfrog",
        title: "Fast Frog",
        about: "@fastfrog",
        count: 6,
        since: "2026-12-16T15:00Z",
        taken: { you: true },
      },
      { ...row, kind: "review", id: "a", title: "The new level is way too hard.", about: "Moss Runner", count: 3 },
      {
        ...row,
        kind: "talk",
        id: "b",
        title: "Any tips for a very long name of a level that nobody has ever finished before?",
        about: "Hop Lab",
        count: 2,
        own: "yours",
      },
      {
        ...row,
        kind: "maker",
        id: "c",
        title: "Send me your password.",
        about: "Moss Runner",
        since: "2026-12-17T17:58Z",
      },
      {
        ...row,
        kind: "answer",
        id: "d",
        title: "Try the next level.",
        about: "Hop Lab",
        since: "2026-12-17T17:59:40Z",
      },
      {
        ...row,
        kind: "player",
        id: "m",
        title: "You're useless. Give up.",
        about: "Moss Runner",
        since: "2026-12-17T17:59:50Z",
      },
    ],
  };
  const found = (state: "sure" | "fairly" | "unsure", verdict: "fine" | "no" | "unsure", saw = "") =>
    ({ state, verdict, saw }) as const;
  const STATES = ["serious", "look", "lookOver", "fine"] as const;
  const looked = <T extends object>(rows: T[], all = true) =>
    rows.map((row, i) => ({ ...row, seen: all ? STATES[i % 4] : STATES[i] }));
  const stores: ReportQueue["stores"] = [
    { slug: "bog-bash", name: "Bog Bash", by: "Theo", at: "2026-12-17T16:12Z" },
    {
      slug: "hop-lab",
      name: "Hop Lab and the Very Long Way Back to the Old Lily Pond",
      by: null,
      at: "2026-12-16T09:30Z",
    },
  ];
  const noGames: ReportQueue = { ...reports, rows: reports.rows.slice(1) };
  /** Every room there will be, for each job that sees it (staff spec, section 2.4). */
  const own = ["first_week", "practice", "how", "record"] as const,
    cases = ["games", "reports", "held", "safety"] as const;
  const seen = {
    owner: ["desk", "find", "owner", ...cases, "set_up", "ai", "people", ...own],
    lead: ["desk", "find", ...cases, "set_up", "ai", "people", ...own],
    checker: ["desk", "find", ...cases, "ai", ...own],
    help: ["desk", "find", ...own],
    money: ["desk", "find", ...own],
    read_only: ["desk", ...own],
  } as const;
  const shell = (job: Shell["job"], name = "Ava", firstWeek = false): Shell => ({
    name,
    photo: name === "Ava" ? photo : null,
    job,
    firstWeek,
    ticked: false,
    unreported: null,
    rooms: seen[job].map(id => ({ id, href: "#" + id })),
  });
  const reply = { ...answer, kind: "reply" as const, words: "Jump earlier!" };
  const calm: DeskView = { now: queue.now, rows: [], asks: [], rest: null, away: null, watch: null, solo: false };
  const due = (id: DeskView["rows"][number]["id"], n: number, since: string | null = null, of?: number) => ({
    id,
    href: "#" + id,
    n,
    since,
    of,
  });
  const morning = [
    due("asks", 1, "2026-12-17T10:00Z"),
    due("games", 3, "2026-12-15T18:00Z"),
    due("reports", 12, "2026-12-14T18:00Z"),
    due("held", 5, "2026-12-17T17:10Z"),
    due("appeals", 2),
    due("lookOver", 4, "2026-12-16T18:00Z"),
    due("lostPhones", 1),
    due("ai", 3, null, 5),
  ];
  const typed = "How many reports are open?";
  const refund: DeskView["asks"][number] = {
    id: "r".repeat(24),
    kind: "refund",
    about: { id: "a".repeat(24), name: "Dana Marsh" },
    by: "Kai",
    mine: false,
    reason: "twice",
    cents: 999,
    why: "Charged twice",
    at: "2026-12-17T10:00Z",
    seat: "second",
  };
  const refunds: DeskView = {
    ...calm,
    asks: [
      refund,
      {
        ...refund,
        id: "s".repeat(24),
        about: { id: "b".repeat(24), name: "Bartholomew Featherstonehaugh-Cholmondeley" },
        by: null,
        reason: "asked",
        why: "They asked in a help chat",
      },
    ],
  };
</script>

<Story asChild name="ToCheck ready"><ToCheck onback={() => {}} view={queue} /></Story>
<Story asChild name="ToCheck empty"><ToCheck onback={() => {}} view={{ ...queue, waiting: [], listings: [] }} /></Story>
<Story asChild name="ToCheck extras alone"><ToCheck onback={() => {}} view={{ ...queue, waiting: [] }} /></Story>
<Story asChild name="ListingCase extra"><ListingCase onback={() => {}} view={extra} /></Story>
<Story asChild name="ListingCase change"><ListingCase onback={() => {}} view={change} /></Story>
<Story asChild name="ListingCase change out of the store">
  <ListingCase onback={() => {}} view={{ ...change, off: true } as Listing} />
</Story>
<Story asChild name="ListingCase season over"><ListingCase onback={() => {}} view={season} /></Story>
<Story asChild name="ListingCase no game">
  <ListingCase onback={() => {}} view={{ ...extra, plays: null, stop: "no_game" }} />
</Story>
<Story asChild name="ListingCase game not out">
  <ListingCase onback={() => {}} view={{ ...extra, plays: "waiting" }} />
</Story>
<Story asChild name="ListingCase achievement"><ListingCase onback={() => {}} view={award} /></Story>
<Story asChild name="ListingCase achievement change">
  <ListingCase
    onback={() => {}}
    view={{ ...award, out: { name: "Dry feet", how: "Keep dry.", secret: false } } as Listing}
  />
</Story>
<Story asChild name="ListingCase language"><ListingCase onback={() => {}} view={arabic} /></Story>
<Story asChild name="ListingCase language change">
  <ListingCase
    onback={() => {}}
    view={{
      ...arabic,
      out: { name: "Arabic (العربية)" },
      asked: { name: "Arabic (العربية)", lines: [{ from: "Party hats", to: "قبعات الحفلة", was: "قبعات" }] },
    } as Listing}
  />
</Story>
<Story asChild name="LanguagesCase ready"><LanguagesCase onback={() => {}} view={languages} /></Story>
<Story asChild name="LanguagesCase asking"><LanguagesCase onback={() => {}} view={languages} asking /></Story>
<Story asChild name="LanguagesCase one">
  <LanguagesCase onback={() => {}} view={{ ...languages, languages: languages.languages.slice(0, 1) }} />
</Story>
<Story asChild name="LanguagesCase own">
  <LanguagesCase onback={() => {}} view={{ ...languages, own: "yours" }} />
</Story>
<Story asChild name="ToCheck languages together">
  <ToCheck onback={() => {}} view={{ ...queue, waiting: [], listings: [...queue.listings, japaneseToo] }} />
</Story>
<Story asChild name="ListingCase version"><ListingCase onback={() => {}} view={version} /></Story>
<Story asChild name="ListingCase version change">
  <ListingCase
    onback={() => {}}
    view={{
      ...version,
      out: { name: "Uncensored version", says: "More blood.", age: "18+" },
      findings: undefined,
      files: { ...version.files, flags: null, fresh: false },
    } as Listing}
  />
</Story>
<Story asChild name="ListingCase version with things found">
  <ListingCase
    onback={() => {}}
    view={{
      ...version,
      findings: ["A website it didn't list · cdn.example"],
      files: { ...version.files, flags: ["unlisted_host"], outside: ["scores.example"], unlisted: ["cdn.example"] },
    } as Listing}
  />
</Story>
<Story asChild name="ListingCase version send back">
  <ListingCase onback={() => {}} view={version} initial="sent_back" />
</Story>
<Story asChild name="ListingCase version let in">
  <ListingCase onback={() => {}} view={version} initial="accepted" />
</Story>
<Story asChild name="ListingCase our AI beside pictures"><ListingCase onback={() => {}} view={besidePictures} /></Story>
<Story asChild name="ListingCase same picture"><ListingCase onback={() => {}} view={samePicture} /></Story>
<Story asChild name="ListingCase no lock yet">
  <ListingCase onback={() => {}} view={{ ...besidePictures, locks: false }} />
</Story>
<Story asChild name="ListingCase own"><ListingCase onback={() => {}} view={{ ...extra, own: "yours" }} /></Story>
<Story asChild name="ListingCase send back"><ListingCase onback={() => {}} view={extra} initial="sent_back" /></Story>
<Story asChild name="ListingCase let in"><ListingCase onback={() => {}} view={extra} initial="accepted" /></Story>
<Story asChild name="ListingCase let in, not played">
  <ListingCase onback={() => {}} view={{ ...extra, played: false }} initial="accepted" />
</Story>
<Story asChild name="ListingCase let a change in">
  <ListingCase onback={() => {}} view={change} initial="accepted" />
</Story>
<Story asChild name="ToCheck sorted">
  <ToCheck onback={() => {}} view={{ ...queue, waiting: looked(queue.waiting) }} />
</Story>
<Story asChild name="CaseScreen AI sure">
  <CaseScreen onback={() => {}} view={{ ...view, ai: found("sure", "no", "wont_start") }} />
</Story>
<Story asChild name="CaseScreen asked again">
  <CaseScreen
    onback={() => {}}
    view={{
      ...view,
      ai: found("sure", "no", "ads"),
      asked: { byAi: true, words: "It has no ads. That sign in level 2 is part of the story." },
    }}
  />
</Story>
<Story asChild name="CaseScreen AI resting">
  <CaseScreen onback={() => {}} view={{ ...view, ai: { state: "off" } }} />
</Story>
<Story asChild name="CaseScreen AI at its limit">
  <CaseScreen onback={() => {}} view={{ ...view, ai: { state: "limit" } }} />
</Story>
<Story asChild name="CaseScreen AI resting until tomorrow">
  <CaseScreen onback={() => {}} view={{ ...view, ai: { state: "day" } }} />
</Story>
<Story asChild name="CaseScreen AI stopped itself">
  <CaseScreen onback={() => {}} view={{ ...view, ai: { state: "over" } }} />
</Story>
<Story asChild name="ReportsList sorted">
  <ReportsList onback={() => {}} view={{ ...reports, rows: looked(reports.rows) }} />
</Story>
<Story asChild name="ReportsList some looked at">
  <ReportsList onback={() => {}} view={{ ...reports, rows: looked(reports.rows, false) }} />
</Story>
<Story asChild name="PostCase AI sure">
  <PostCase onback={() => {}} view={{ ...post, ai: found("sure", "fine") }} />
</Story>
<Story asChild name="PageCase AI fairly sure">
  <PageCase onback={() => {}} view={{ ...page, ai: found("fairly", "no", "copied") }} />
</Story>
<Story asChild name="ReportCase AI not sure">
  <ReportCase onback={() => {}} view={{ ...reported, ai: found("unsure", "unsure", "copied") }} />
</Story>
<Story asChild name="ReportCase nothing left">
  <ReportCase onback={() => {}} view={{ ...reported, reports: [] }} />
</Story>
<Story asChild name="ReportCase AI hasn't looked">
  <ReportCase onback={() => {}} view={{ ...reported, ai: { state: "none" } }} />
</Story>
<Story asChild name="CaseScreen ready"><CaseScreen onback={() => {}} {view} /></Story>
<Story asChild name="CaseScreen decided">
  <CaseScreen
    onback={() => {}}
    view={{
      ...view,
      ...over,
      kind: "game",
      decision: {
        did: "gameIn",
        by: { actor: "person", actorName: "Sam" },
        at: "2026-12-16T21:40Z",
        day: "2026-12-18",
      },
    }}
  />
</Story>
<Story asChild name="CaseScreen sent back by Ruken">
  <CaseScreen
    onback={() => {}}
    view={{
      ...view,
      ...over,
      kind: "game",
      decision: { did: "gameBack", by: { actor: "system", actorName: null }, at: "2026-12-16T21:40Z", day: null },
    }}
  />
</Story>
<Story asChild name="CaseScreen let in, and out">
  <CaseScreen
    onback={() => {}}
    view={{
      ...view,
      ...over,
      canRemove: true,
      decision: { did: "gameIn", by: { actor: "person", actorName: "Sam" }, at: "2026-12-16T21:40Z", day: null },
    }}
  />
</Story>
<Story asChild name="CaseScreen let in">
  <CaseScreen onback={() => {}} view={{ ...view, kind: "game", canRemove: false }} initial="accept" />
</Story>
<Story asChild name="CaseScreen let in, not played">
  <CaseScreen onback={() => {}} view={{ ...view, played: false }} initial="accept" />
</Story>
<Story asChild name="CaseScreen picture on news">
  <CaseScreen
    onback={() => {}}
    view={{
      ...view,
      updates: [
        {
          title: "Night pond",
          body: "A new pond, lit by fireflies.",
          picture: { key: "news.jpg", src: shot },
          held: true,
        },
      ],
    }}
  />
</Story>
<Story asChild name="CaseScreen can lock">
  <CaseScreen
    onback={() => {}}
    view={{
      ...view,
      lock: "yes",
      updates: [
        {
          title: "Night pond",
          body: "A new pond, lit by fireflies.",
          picture: { key: "news.jpg", src: shot },
          held: true,
        },
      ],
    }}
  />
</Story>
<Story asChild name="CaseScreen our AI beside files"><CaseScreen onback={() => {}} view={besideFiles} /></Story>
<Story asChild name="CaseScreen own"><CaseScreen onback={() => {}} view={{ ...view, own: "yours" }} /></Story>
<Story asChild name="CaseScreen send back"><CaseScreen onback={() => {}} {view} initial="send-back" /></Story>
<Story asChild name="CaseScreen reported by them">
  <CaseScreen onback={() => {}} view={{ ...view, canRemove: false, rest: "down_reported" }} />
</Story>
<Story asChild name="CaseScreen files not copied">
  <CaseScreen onback={() => {}} view={{ ...view, waiting: false, canRemove: false, rest: "not_copied" }} />
</Story>
<Story asChild name="CaseScreen take down"><CaseScreen onback={() => {}} {view} initial="take-down" /></Story>
<Story asChild name="ReportsList ready"><ReportsList onback={() => {}} view={reports} /></Story>
<Story asChild name="ReportsList with asks to look again">
  <ReportsList onback={() => {}} view={reports} again={{ n: 1, others: 1 }} />
</Story>
<Story asChild name="ReportsList yours">
  <ReportsList onback={() => {}} view={reports} sample={{ show: "yours" }} />
</Story>
<Story asChild name="ReportsList none yours">
  <ReportsList onback={() => {}} view={{ ...reports, rows: reports.rows.slice(0, 1) }} sample={{ show: "yours" }} />
</Story>
<Story asChild name="ReportsList picked"><ReportsList onback={() => {}} view={noGames} sample={{ picked: 3 }} /></Story>
<Story asChild name="ReportsList picked with a game">
  <ReportsList onback={() => {}} view={reports} sample={{ picked: 3 }} />
</Story>
<Story asChild name="ReportsList leave all">
  <ReportsList onback={() => {}} view={noGames} sample={{ picked: 3, ask: "leave" }} />
</Story>
<Story asChild name="ReportsList take all down">
  <ReportsList onback={() => {}} view={noGames} sample={{ picked: 1, ask: "down" }} />
</Story>
<Story asChild name="ReportsList some failed">
  <ReportsList
    onback={() => {}}
    view={reports}
    sample={{
      results: ["failed", "gone", "changed", "limited"],
      said: "3 left up. 4 didn't go through. They're still in the list.",
    }}
  />
</Story>
<Story asChild name="ReportsList picked again after some failed">
  <ReportsList
    onback={() => {}}
    view={noGames}
    sample={{ picked: 2, results: ["failed", "limited"], said: "1 taken down. We couldn't confirm 1." }}
  />
</Story>
<Story asChild name="ReportsList empty">
  <ReportsList onback={() => {}} view={{ now: queue.now, rows: [], stores: [] }} />
</Story>
<Story asChild name="ReportsList stores off">
  <ReportsList onback={() => {}} view={{ ...reports, stores }} again={{ n: 2, others: 0 }} />
</Story>
<Story asChild name="ReportsList stores off, no reports">
  <ReportsList onback={() => {}} view={{ now: queue.now, rows: [], stores }} />
</Story>
<Story asChild name="PageCase ready"><PageCase onback={() => {}} view={page} /></Story>
<Story asChild name="PageCase leave up"><PageCase onback={() => {}} view={page} sample={{ ask: "leave-up" }} /></Story>
<Story asChild name="PageCase take down">
  <PageCase onback={() => {}} view={page} sample={{ ask: "take-down" }} />
</Story>
<Story asChild name="PageCase saving">
  <PageCase onback={() => {}} view={page} sample={{ ask: "leave-up", phase: "saving" }} />
</Story>
<Story asChild name="PageCase failed">
  <PageCase onback={() => {}} view={page} sample={{ ask: "take-down", phase: "failed" }} />
</Story>
<Story asChild name="PageCase done"><PageCase onback={() => {}} view={page} sample={{ phase: "done" }} /></Story>
<Story asChild name="PageCase changed"><PageCase onback={() => {}} view={page} sample={{ phase: "changed" }} /></Story>
<Story asChild name="PageCase own"><PageCase onback={() => {}} view={{ ...page, own: "reported" }} /></Story>
<Story asChild name="PageCase down already">
  <PageCase onback={() => {}} view={{ ...page, reports: [], listed: false, takenDown: true }} />
</Story>
<Story asChild name="PageCase owner took it down">
  <PageCase onback={() => {}} view={{ ...page, listed: false, banner: shot }} />
</Story>
<Story asChild name="PageCase pictures"><PageCase onback={() => {}} view={withPictures} lock={{ src: shot }} /></Story>
<Story asChild name="PageCase pictures lock">
  <PageCase onback={() => {}} view={withPictures} lock={{ src: shot, ask: "photo" }} />
</Story>
<Story asChild name="PageCase pictures down already">
  <PageCase
    onback={() => {}}
    view={{ ...withPictures, reports: [], listed: false, takenDown: true }}
    lock={{ src: shot }}
  />
</Story>
<Story asChild name="PageCase no reports">
  <PageCase onback={() => {}} view={{ ...page, reports: [], photo: null, banner: null, oneLine: "", links: [] }} />
</Story>
<Story asChild name="ReportCase ready"><ReportCase onback={() => {}} view={reported} /></Story>
<Story asChild name="ReportCase off Ruken">
  <ReportCase
    onback={() => {}}
    view={{ ...reported, state: "taken_off", href: null, clips: [], pictures: [], about: null }}
  />
</Story>
<Story asChild name="CaseScreen no lock yet">
  <CaseScreen onback={() => {}} view={{ ...besideFiles, locks: false }} />
</Story>
<Story asChild name="ReportCase no lock yet, owner">
  <ReportCase onback={() => {}} view={{ ...reported, lock: "owner", locks: false }} />
</Story>
<Story asChild name="ReportCase owner can lock">
  <ReportCase onback={() => {}} view={{ ...reported, lock: "owner" }} />
</Story>
<Story asChild name="ReportCase our AI beside files">
  <ReportCase
    onback={() => {}}
    view={{ ...reported, lock: "owner", clips: besideFiles.clips, pictures: besideFiles.pictures }}
  />
</Story>
<Story asChild name="ReportCase own"><ReportCase onback={() => {}} view={{ ...reported, own: "reported" }} /></Story>
<Story asChild name="ReportCase only leave up">
  <ReportCase onback={() => {}} view={{ ...reported, canRemove: false, rest: "down_reported" }} />
</Story>
<Story asChild name="ReportCase take down"><ReportCase onback={() => {}} view={reported} initial="take-down" /></Story>
<Story asChild name="ReportCase leave up"><ReportCase onback={() => {}} view={reported} initial="leave-up" /></Story>
<Story asChild name="ReportCase store off, no reports">
  <ReportCase
    onback={() => {}}
    view={{ ...reported, reports: [], store: { maker: view.maker, off: storeOff, can: true } }}
  />
</Story>
<Story asChild name="ReportCase store on">
  <ReportCase onback={() => {}} view={{ ...reported, store: selling.store }} />
</Story>
<Story asChild name="PostCase AI when it went up">
  <PostCase onback={() => {}} view={{ ...post, ai: { state: "none" }, went: found("fairly", "fine") }} />
</Story>
<Story asChild name="PostCase AI both times">
  <PostCase
    onback={() => {}}
    view={{ ...post, ai: found("sure", "no", "hateful"), went: found("unsure", "unsure", "hateful") }}
  />
</Story>
<Story asChild name="PostCase AI not sure">
  <PostCase onback={() => {}} view={{ ...post, ai: found("unsure", "unsure", "hateful") }} />
</Story>
<Story asChild name="PostCase owner"><PostCase onback={() => {}} view={{ ...post, owner: true }} /></Story>
<Story asChild name="PostCase review ready"><PostCase onback={() => {}} view={review} /></Story>
<Story asChild name="PostCase answer ready"><PostCase onback={() => {}} view={answer} /></Story>
<Story asChild name="PostCase talk ready"><PostCase onback={() => {}} view={talk} /></Story>
<Story asChild name="PostCase reply ready"><PostCase onback={() => {}} view={reply} /></Story>
<Story asChild name="PostCase deciding"><PostCase onback={() => {}} view={post} initial="deciding" /></Story>
<Story asChild name="PostCase decided"><PostCase onback={() => {}} view={post} initial="decided" /></Story>
<Story asChild name="PostCase conflict"><PostCase onback={() => {}} view={post} initial="conflict" /></Story>
<Story asChild name="PostCase failed"><PostCase onback={() => {}} view={post} initial="failed" /></Story>
<Story asChild name="PostCase limited"><PostCase onback={() => {}} view={post} initial="limited" /></Story>
<Story asChild name="PostCase locked"><PostCase onback={() => {}} view={post} initial="locked" /></Story>
<Story asChild name="PostCase locked, storage down"><PostCase onback={() => {}} view={post} initial="waits" /></Story>
<Story asChild name="PostCase only stars"><PostCase onback={() => {}} view={{ ...post, words: null }} /></Story>
<Story asChild name="PostCase own"><PostCase onback={() => {}} view={{ ...post, own: "yours" }} /></Story>
<Story asChild name="PostCase on their game">
  <PostCase onback={() => {}} view={{ ...post, own: "on_your_game" }} />
</Story>
<Story asChild name="PostCase part of it theirs">
  <PostCase onback={() => {}} view={{ ...post, own: "part_yours" }} />
</Story>
<Story asChild name="PostCase take down"><PostCase onback={() => {}} view={post} confirmDown /></Story>
<Story asChild name="PostCase no lock yet"><PostCase onback={() => {}} view={{ ...post, locks: false }} /></Story>
<Story asChild name="PostCase no lock yet, owner">
  <PostCase onback={() => {}} view={{ ...post, owner: true, locks: false }} />
</Story>
<Story asChild name="PostCase taken down, owner">
  <PostCase onback={() => {}} view={{ ...post, owner: true, locks: false, down: true, reports: [] }} />
</Story>
<Story asChild name="PostCase taken down, with a lock">
  <PostCase onback={() => {}} view={{ ...post, down: true, reports: [] }} />
</Story>
<Story asChild name="PostCase taken down, with a lock, owner">
  <PostCase onback={() => {}} view={{ ...post, owner: true, down: true, reports: [] }} />
</Story>
<Story asChild name="PostCase taken down, own">
  <PostCase onback={() => {}} view={{ ...post, own: "reported", down: true, reports: [] }} />
</Story>
<Story asChild name="PostCase taken down, only stars">
  <PostCase onback={() => {}} view={{ ...post, words: null, down: true, reports: [] }} />
</Story>
<Story asChild name="PostGone locked">
  <PostGone onback={() => {}} view={{ kind: "review", id: "sample", owner: false, gone: "locked" }} />
</Story>
<Story asChild name="PostGone locked, owner">
  <PostGone onback={() => {}} view={{ kind: "review", id: "sample", owner: true, gone: "locked" }} />
</Story>
<Story asChild name="PostGone deleted">
  <PostGone onback={() => {}} view={{ kind: "talk", id: "sample", owner: false, gone: "deleted" }} />
</Story>
<Story asChild name="PostGone deleted, owner">
  <PostGone onback={() => {}} view={{ kind: "talk", id: "sample", owner: true, gone: "deleted" }} />
</Story>
<Story asChild name="PostCase take down, no lock yet">
  <PostCase onback={() => {}} view={{ ...post, locks: false }} confirmDown />
</Story>
<Story asChild name="PostCase lock"><PostCase onback={() => {}} view={post} confirmLock /></Story>
{#snippet desk(view: Shell, more: Partial<DeskView> = {}, asked?: AskAiSample)}<StaffShell {view} current="desk">
    <Desk {view} desk={{ ...calm, ...more }} {asked} />
  </StaffShell>{/snippet}
<Story asChild name="StaffShell owner">{@render desk(shell("owner"))}</Story>
<Story asChild name="StaffShell lead">{@render desk(shell("lead", "Sam"))}</Story>
<Story asChild name="StaffShell checker">{@render desk(shell("checker", "Rae", true))}</Story>
<Story asChild name="StaffShell help">{@render desk(shell("help", "Kai"))}</Story>
<Story asChild name="StaffShell money">{@render desk(shell("money", "Noor"))}</Story>
<Story asChild name="StaffShell read only">{@render desk(shell("read_only", "Lena"))}</Story>
<Story asChild name="StaffShell no rooms yet">
  {@render desk({ ...shell("help", "Kai"), rooms: [{ id: "desk", href: "#desk" }] })}
</Story>
<Story asChild name="Desk morning">
  {@render desk(
    { ...shell("owner"), unreported: { count: 1, since: "2026-12-17T14:00Z", now: queue.now } },
    { rows: morning, solo: true },
  )}
</Story>
<Story asChild name="Desk someone may need help">
  {@render desk(shell("checker", "Theo"), {
    rows: [
      due("care", 1, "2026-12-17T17:20Z"),
      ...morning.filter(({ id }) => !["asks", "lookOver", "lostPhones"].includes(id)),
    ],
  })}
</Story>
<Story asChild name="Desk owner away">
  {@render desk(shell("owner"), {
    rows: [due("owner", 2)],
    away: { who: "own", owner: "Ava", until: "2026-12-28T06:00Z", cover: "Sam" },
    watch: {
      shut: null,
      stopped: ["pictures", "refused"],
      signIns: [
        { name: "Sam", at: ["2026-12-17T15:02Z", "2026-12-16T21:40Z"] },
        { name: null, at: ["2026-12-17T14:00Z"] },
      ],
      locked: [{ name: "Rae", at: "2026-12-17T16:12Z" }],
      looks: [{ id: "k", name: "Kai", n: 34 }],
    },
  })}
</Story>
<Story asChild name="Desk nothing checks new posts">
  {@render desk(shell("owner"), { watch: { shut: "key", stopped: [], signIns: [], locked: [], looks: [] } })}
</Story>
<Story asChild name="Desk nothing checks new posts, and work waits">
  {@render desk(shell("owner"), {
    rows: morning,
    watch: { shut: "key", stopped: ["staff"], signIns: [], locked: [], looks: [] },
  })}
</Story>
<Story asChild name="Desk nothing checks new posts, no credit">
  {@render desk(shell("owner"), { watch: { shut: "money", stopped: [], signIns: [], locked: [], looks: [] } })}
</Story>
<Story asChild name="Desk nothing checks new posts, no key">
  {@render desk(shell("owner"), { watch: { shut: "none", stopped: [], signIns: [], locked: [], looks: [] } })}
</Story>
<Story asChild name="Desk an account can't be deleted">
  {@render desk(shell("owner"), { watch: { shut: null, stopped: ["purge"], signIns: [], locked: [], looks: [] } })}
</Story>
<Story asChild name="Desk nobody signed in">
  {@render desk(shell("owner"), { watch: { shut: null, stopped: [], signIns: [], locked: [], looks: [] } })}
</Story>
<Story asChild name="Desk cover">
  {@render desk(shell("lead", "Sam"), {
    away: { who: "cover", owner: "Ava", until: "2026-12-28T06:00Z", cover: "Sam" },
  })}
</Story>
<Story asChild name="Desk ask the cover">
  {@render desk(shell("help", "Kai"), {
    away: { who: "other", owner: "Ava", until: "2026-12-28T06:00Z", cover: "Sam" },
  })}
</Story>
<Story asChild name="Desk morning checker">
  {@render desk(shell("checker", "Theo"), {
    rows: morning.filter(({ id }) => !["asks", "lookOver", "lostPhones"].includes(id)),
  })}
</Story>
<Story asChild name="Desk first week">
  {@render desk(shell("checker", "Rae", true), { now: queue.now + 8 * 3600_000 })}
</Story>
<Story asChild name="Desk ai resting">{@render desk(shell("lead", "Sam"), { rest: "off" })}</Story>
<Story asChild name="Desk ai limit">{@render desk(shell("lead", "Sam"), { rest: "limit" })}</Story>
<Story asChild name="Desk ai used up for today">{@render desk(shell("lead", "Sam"), { rest: "day" })}</Story>
<Story asChild name="Desk ai stopped hiding posts">
  {@render desk(shell("owner"), { watch: { shut: null, stopped: ["hiding"], signIns: [], locked: [], looks: [] } })}
</Story>
<Story asChild name="Desk ai stopped itself">
  {@render desk(shell("owner"), {
    rest: "over",
    watch: { shut: null, stopped: ["staff", "rest_money"], signIns: [], locked: [], looks: [] },
  })}
</Story>
<Story asChild name="Desk asking">{@render desk(shell("lead", "Sam"), {}, { question: typed, asking: true })}</Story>
<Story asChild name="Desk answered">
  {@render desk(
    shell("lead", "Sam"),
    {},
    {
      question: typed,
      answer: {
        state: "answered",
        words: "12 reports are open. The oldest has waited 3 days.",
        looked: ["reports", "games"],
      },
    },
  )}
</Story>
<Story asChild name="Desk no answer">
  {@render desk(shell("lead", "Sam"), {}, { question: "How many members are left-handed?", answer: { state: "none" } })}
</Story>
<Story asChild name="Desk not their room">
  {@render desk(shell("help", "Kai"), {}, { question: typed, answer: { state: "no-role", room: "reports" } })}
</Story>
<Story asChild name="Desk the owner's room">
  {@render desk(
    shell("lead", "Sam"),
    {},
    { question: "What did we spend?", answer: { state: "no-role", room: "owner" } },
  )}
</Story>
<Story asChild name="Desk ask failed">
  {@render desk(shell("lead", "Sam"), {}, { question: typed, says: "No answer came back. Try again." })}
</Story>
<Story asChild name="Desk refund asks">
  <StaffShell view={shell("money", "Noor")} current="desk">
    <Desk view={shell("money", "Noor")} desk={refunds} />
  </StaffShell>
</Story>
<Story asChild name="Desk refund asks, read only">
  <StaffShell view={shell("read_only", "Lena")} current="desk">
    <Desk view={shell("read_only", "Lena")} desk={refunds} />
  </StaffShell>
</Story>
<Story asChild name="Desk refund yes">
  <StaffShell view={shell("money", "Noor")} current="desk">
    <Desk view={shell("money", "Noor")} desk={refunds} sample={{ answer: "yes" }} />
  </StaffShell>
</Story>
<Story asChild name="StaffShell queue">
  <StaffShell view={shell("checker", "Theo")} current="games"><ToCheck onback={() => {}} view={queue} /></StaffShell>
</Story>
<Story asChild name="CaseScreen store on"><CaseScreen onback={() => {}} view={selling} /></Story>
<Story asChild name="CaseScreen store off">
  <CaseScreen onback={() => {}} view={{ ...selling, store: { maker: view.maker, off: storeOff, can: true } }} />
</Story>
<Story asChild name="CaseScreen store off, not theirs">
  <CaseScreen
    onback={() => {}}
    view={{ ...selling, store: { maker: view.maker, off: { ...storeOff, by: null }, can: false } }}
  />
</Story>
<Story asChild name="CaseScreen store asking">
  <CaseScreen onback={() => {}} view={selling} store={{ asking: true }} />
</Story>
<Story asChild name="CaseScreen store no why">
  <CaseScreen onback={() => {}} view={selling} store={{ asking: true, says: "Say why first." }} />
</Story>
<Story asChild name="CaseScreen store saving">
  <CaseScreen onback={() => {}} view={selling} store={{ asking: true, typed: storeOff.why, saving: true }} />
</Story>
<Story asChild name="CaseScreen store failed">
  <CaseScreen
    onback={() => {}}
    view={{ ...selling, store: { maker: view.maker, off: storeOff, can: true } }}
    store={{ says: "We couldn’t confirm your decision. Try again." }}
  />
</Story>
<Story asChild name="StaffShell what waits">
  <StaffShell view={shell("owner")} waiting={{ games: 17, reports: 4, held: 120, people: 1 }} current="games">
    <ToCheck onback={() => {}} view={queue} />
  </StaffShell>
</Story>
<Story asChild name="StaffShell open what waits">
  <StaffShell
    view={shell("owner")}
    waiting={{ games: 17, reports: 4, held: 120, people: 1 }}
    current="games"
    sample={{ open: true }}
  >
    <ToCheck onback={() => {}} view={queue} />
  </StaffShell>
</Story>
<Story asChild name="StaffShell case">
  <StaffShell view={shell("checker", "Theo")} current="games"><CaseScreen onback={() => {}} {view} /></StaffShell>
</Story>
<Story asChild name="StaffShell open owner">
  <StaffShell view={shell("owner")} current="games" sample={{ open: true }}>
    <ToCheck onback={() => {}} view={queue} />
  </StaffShell>
</Story>
<Story asChild name="StaffShell open long name">
  <StaffShell
    view={shell("checker", "Bartholomew Featherstonehaugh-Cholmondeley", true)}
    current="first_week"
    sample={{ open: true }}
  >
    <Desk view={shell("checker")} desk={calm} />
  </StaffShell>
</Story>
<Story asChild name="MeCard rest">
  <StaffShell view={shell("lead", "Sam")} current="desk" sample={{ you: "rest" }}>
    <Desk view={shell("lead", "Sam")} desk={calm} />
  </StaffShell>
</Story>
<Story asChild name="MeCard busy">
  <StaffShell view={shell("lead", "Sam")} current="desk" sample={{ you: "busy" }}>
    <Desk view={shell("lead", "Sam")} desk={calm} />
  </StaffShell>
</Story>
<Story asChild name="MeCard failed">
  <StaffShell view={shell("lead", "Sam")} current="desk" sample={{ you: "failed" }}>
    <Desk view={shell("lead", "Sam")} desk={calm} />
  </StaffShell>
</Story>
