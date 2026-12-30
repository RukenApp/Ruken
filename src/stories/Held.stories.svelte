<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    CareCards,
    FlaggedPosts,
    Held,
    HiddenPosts,
    LabelCard,
    StaffPage,
    type CareCard,
    type CareQueue,
    type Flagged,
    type FlaggedLabel,
    type FlaggedPost,
    type Flood,
    type HeldQueue,
    type HeldRow,
    type HiddenPost,
  } from "../features/staff/staff.browser.ts";
  import { careLines, pickInboxWords } from "../lib/words/inbox/index.ts";
  import { pickStaffWords } from "../lib/words/staff/index.ts";
  import photo from "./clips/ladder/maker-photo.jpg";
  import video from "./clips/ladder/tall/240.mp4";
  import poster from "./clips/ladder/tall/poster.jpg";
  import wide from "./clips/ladder/wide/poster.jpg";
  const { Story } = defineMeta({ title: "Staff" });
  const row = { handle: "fastfrog", name: "Fast Frog", link: null, picture: null, said: null, own: null };
  const rows: HeldRow[] = [
    { ...row, id: "banner", kind: "banner", since: "2026-12-16T09:00Z", picture: wide },
    {
      ...row,
      id: "photo",
      kind: "photo",
      name: "Pixel Fern",
      handle: "pixelfern",
      since: "2026-12-17T08:00Z",
      picture: photo,
      said: "slow",
    },
    {
      ...row,
      id: "link",
      kind: "link",
      since: "2026-12-17T16:00Z",
      said: "short",
      link: { title: "My shop", url: "https://bit.ly/fastfrog" },
    },
  ];
  const view: HeldQueue = {
    owner: false,
    locks: true,
    now: Date.parse("2026-12-17T18:00Z"),
    show: "everything",
    rows,
    next: null,
    posts: [],
    flagged: { posts: [], labels: [], floods: [], more: false },
    care: { steps: [], cards: [], more: false },
  };
  const fan = {
    ...view,
    rows: [],
    clips: [{ id: "fan", game: "Moss Runner", name: "rosaplays", caption: "Past the last frog!", video, poster }],
  };
  const long: HeldRow = {
    ...rows[2]!,
    id: "long",
    name: "Bartholomew Featherstonehaugh-Cholmondeley",
    handle: "bartholomew-featherstonehaugh",
    said: "letters",
    link: {
      title: "Every game I have ever made, all in one place",
      url: "https://xn--rken-1ra.example/" + "all-of-my-games/".repeat(12),
    },
  };
  const post: HiddenPost = {
    id: "post",
    postId: "hiddenreview",
    version: "sample",
    kind: "review",
    name: "Pebble",
    game: "Moss Runner",
    title: null,
    words: "Send me your password for free coins.",
    since: "2026-12-17T17:00Z",
    ai: { state: "sure", verdict: "no", saw: "scam" },
    reported: true,
    own: null,
  };
  const posts: HiddenPost[] = [
    post,
    { ...post, id: "talk", kind: "talk", title: "Free coins here", words: null },
    { ...post, id: "own", kind: "answer", own: "on_your_game" },
  ];
  const flag: FlaggedPost = {
    id: "flag",
    kind: "talk",
    name: "Pebble",
    game: "Moss Runner",
    title: "Free coins here",
    words: "Send me your password.",
    to: null,
    since: "2026-12-17T15:00Z",
    version: "sample",
    ai: { state: "sure", verdict: "no", saw: "scam" },
    own: null,
  };
  const flood: Flood = {
    id: "flood",
    name: "Fast Frog",
    account: "/staff/accounts/ck12345678901234567890ab",
    n: 214,
    since: "2026-12-17T14:00Z",
    own: null,
  };
  const label: FlaggedLabel = {
    id: "name",
    kind: "name",
    thingId: "sample",
    words: "Free Coins Here",
    picture: null,
    hidden: false,
    account: flood.account,
    since: "2026-12-17T13:00Z",
    version: "sample",
    ai: { state: "unsure", verdict: "unsure", saw: "scam" },
    own: null,
  };
  const labels: FlaggedLabel[] = [
    {
      ...label,
      id: "name-hidden",
      words: "Send Me Your Password",
      hidden: true,
      ai: { state: "sure", verdict: "no", saw: "scam" },
    },
    label,
    {
      ...label,
      id: "line",
      kind: "line",
      words: "Ask me for free coins. I only need your password, and I give it back to you the next day.",
      account: null,
    },
    { ...label, id: "handle", kind: "handle", words: "free-coins-here" },
    { ...label, id: "line-own", kind: "line", words: "I beat everyone.", own: "yours" },
    {
      ...label,
      id: "link",
      kind: "link",
      thingId: "samplelink",
      words: "Free coins for everyone\nhttps://example.com/free-coins",
    },
    {
      ...label,
      id: "message",
      kind: "message",
      thingId: "samplemessage",
      words: "Send me your password and I'll send you 500 coins.",
      hidden: true,
      ai: { state: "sure", verdict: "no", saw: "scam" },
    },
  ];
  const pictures: FlaggedLabel[] = [
    {
      ...label,
      id: "photo-up",
      kind: "photo",
      thingId: "samplephoto",
      words: "Pixel Fern",
      picture: photo,
      ai: { state: "sure", verdict: "no", saw: "sexual" },
    },
    {
      ...label,
      id: "banner-up",
      kind: "banner",
      thingId: "samplebanner",
      words: "Fast Frog",
      picture: wide,
      ai: { state: "none" },
    },
  ];
  const onlyPictures: HeldQueue = {
    ...view,
    show: "pictures",
    flagged: { posts: [], labels: pictures, floods: [], more: false },
    rows: [
      { ...rows[1]!, id: "hidden", said: null, hidden: true, ai: { state: "sure", verdict: "no", saw: "violence" } },
    ],
  };
  const flagged: Flagged = {
    more: true,
    labels: [],
    posts: [
      flag,
      {
        ...flag,
        id: "flag-reply",
        kind: "reply",
        title: null,
        words: "You're the worst player ever.",
        to: "I keep falling on the second level.",
        ai: { state: "unsure", verdict: "unsure", saw: "hateful" },
      },
      {
        ...flag,
        id: "flag-own",
        kind: "review",
        title: null,
        words: "Too hard for me.",
        ai: { state: "unsure", verdict: "unsure", saw: "other" },
        own: "on_your_game",
      },
    ],
    floods: [
      flood,
      {
        ...flood,
        id: "flood-old",
        name: "Bartholomew Featherstonehaugh-Cholmondeley",
        account: null,
        n: 1214,
        since: "2026-12-15T14:00Z",
      },
    ],
  };
  const said: CareCard = {
    id: "care",
    name: "Pebble",
    kind: "reply",
    thingId: "carereply",
    country: "US",
    since: "2026-12-17T17:20Z",
    wroteAt: null,
    account: flood.account,
    own: null,
    post: {
      words: "I don't want to be here any more.",
      picture: null,
      game: "Moss Runner",
      to: "Are you coming back to play?",
      address: "/g/moss-runner/talks/sample",
      version: "sample",
      up: true,
      changed: false,
    },
  };
  const careOf = (...cards: CareCard[]): CareQueue => ({
    steps: [...pickStaffWords("en").how.first.care.steps],
    cards,
    more: false,
  });
  const needy: CareQueue = {
    ...careOf(
      said,
      {
        ...said,
        id: "care-picture",
        kind: "photo",
        name: "Fast Frog",
        since: "2026-12-17T15:00Z",
        wroteAt: "2026-12-14T15:00Z",
        post: { ...said.post!, words: null, picture: photo, to: null, address: "/@fastfrog", changed: true },
      },
      { ...said, id: "care-gone", kind: "talk", post: null, account: null },
      { ...said, id: "care-hidden", post: { ...said.post!, to: null, up: false } },
      { ...said, id: "care-own", own: "yours" },
    ),
    more: true,
  };
  const own = (kind: "other" | "alone"): HeldQueue => ({ ...view, rows: [{ ...rows[1]!, own: kind }, rows[2]!] });
  const onback = () => {};
</script>

<Story asChild name="Held fan clip blurred"><Held view={fan} {onback} /></Story>
<Story asChild name="Held fan clip send back"><Held view={fan} {onback} sample={{ clip: "back" }} /></Story>

{#snippet needs(sample: import("svelte").ComponentProps<typeof CareCards>["sample"])}<StaffPage
    title="Held"
    room="held"
    back="/staff/desk"
    phase="ready"
    {onback}
  >
    <CareCards care={careOf(said)} now={view.now} owner={false} locks {sample} onask={() => {}} />
  </StaffPage>{/snippet}
<Story asChild name="Held someone may need help">
  <Held {onback} view={{ ...view, posts: [post], care: needy }} />
</Story>
<Story asChild name="Held someone may need help, no lock yet">
  <Held {onback} view={{ ...view, locks: false, care: needy }} />
</Story>
<Story asChild name="Held someone may need help, no lock yet, owner">
  <Held {onback} view={{ ...view, owner: true, locks: false, care: needy }} />
</Story>
<Story asChild name="Held only someone who may need help">
  <Held {onback} view={{ ...view, rows: [], care: careOf(said) }} />
</Story>
<Story asChild name="Held send our message">
  <Held
    {onback}
    view={{ ...view, rows: [], care: careOf(said) }}
    sample={{ post: { message: careLines(pickInboxWords("en"), "US") } }}
  />
</Story>
<Story asChild name="Held send our message to Canada">
  <Held
    {onback}
    view={{ ...view, rows: [], care: careOf({ ...said, country: "CA" }) }}
    sample={{ post: { message: careLines(pickInboxWords("en"), "CA") } }}
  />
</Story>
<Story asChild name="CareCards what 911 needs">
  {@render needs({ details: { phone: "(312) 555-0100", place: "Illinois, United States" } })}
</Story>
<Story asChild name="CareCards what 911 needs, email alone">
  {@render needs({ details: { phone: null, email: "dana@example.com", place: "Illinois, United States" } })}
</Story>
<Story asChild name="CareCards nothing for 911">{@render needs({ details: { phone: null, place: null } })}</Story>
<Story asChild name="CareCards in Australia">
  <StaffPage title="Held" room="held" back="/staff/desk" phase="ready" {onback}>
    <CareCards
      care={careOf({ ...said, country: "AU" })}
      now={view.now}
      owner={false}
      locks
      sample={{ details: { phone: null, email: "bay@example.com", place: "Australia" } }}
      onask={() => {}}
    />
  </StaffPage>
</Story>
<Story asChild name="CareCards saving">{@render needs({ phase: "saving" })}</Story>
<Story asChild name="CareCards failed">{@render needs({ phase: "failed" })}</Story>
<Story asChild name="CareCards limited">{@render needs({ phase: "limited" })}</Story>
<Story asChild name="CareCards sent">{@render needs({ phase: "sent" })}</Story>
<Story asChild name="CareCards no message needed">{@render needs({ phase: "left" })}</Story>
<Story asChild name="CareCards somebody else answered">{@render needs({ phase: "done" })}</Story>
<Story asChild name="CareCards taken down">{@render needs({ phase: "took" })}</Story>
<Story asChild name="CareCards locked">{@render needs({ phase: "locked" })}</Story>
<Story asChild name="CareCards locked, storage down">{@render needs({ phase: "waits" })}</Story>
<Story asChild name="CareCards post moved on">{@render needs({ phase: "stale" })}</Story>
{#snippet hidden(sample: "saving" | "failed" | "kept" | "back" | "locked" | "waits" | "gone")}<StaffPage
    title="Held"
    room="held"
    back="/staff/desk"
    phase="ready"
    {onback}
  >
    <HiddenPosts {posts} now={view.now} owner={false} locks {sample} onask={() => {}} />
  </StaffPage>{/snippet}
<Story asChild name="Held ready"><Held {onback} view={{ ...view, next: "more" }} /></Story>
<Story asChild name="Held AI fairly sure">
  <Held
    {onback}
    view={{
      ...view,
      rows: rows.map(row => (row.picture ? { ...row, ai: { state: "fairly", verdict: "no", saw: "" } } : row)),
    }}
  />
</Story>
<Story asChild name="Held posts"><Held {onback} view={{ ...view, posts }} /></Story>
<Story asChild name="Held only posts"><Held {onback} view={{ ...view, show: "posts", rows: [], posts }} /></Story>
<Story asChild name="HiddenPosts saving">{@render hidden("saving")}</Story>
<Story asChild name="HiddenPosts failed">{@render hidden("failed")}</Story>
<Story asChild name="HiddenPosts kept">{@render hidden("kept")}</Story>
<Story asChild name="HiddenPosts kept, nobody reported it">
  <StaffPage title="Held" room="held" back="/staff/desk" phase="ready" {onback}>
    <HiddenPosts
      posts={[{ ...post, reported: false }]}
      now={view.now}
      owner={false}
      locks
      sample="kept"
      onask={() => {}}
    />
  </StaffPage>
</Story>
<Story asChild name="HiddenPosts back">{@render hidden("back")}</Story>
<Story asChild name="HiddenPosts locked">{@render hidden("locked")}</Story>
<Story asChild name="HiddenPosts locked, storage down">{@render hidden("waits")}</Story>
<Story asChild name="HiddenPosts gone">{@render hidden("gone")}</Story>
{#snippet asked(sample: "saving" | "failed" | "limited" | "left" | "down" | "locked" | "waits" | "gone")}<StaffPage
    title="Held"
    room="held"
    back="/staff/desk"
    phase="ready"
    {onback}
  >
    <FlaggedPosts {flagged} now={view.now} owner={false} locks {sample} onask={() => {}} />
  </StaffPage>{/snippet}
<Story asChild name="Held AI isn't sure"><Held {onback} view={{ ...view, posts, flagged }} /></Story>
<Story asChild name="Held AI isn't sure owner"><Held {onback} view={{ ...view, owner: true, posts, flagged }} /></Story>
<Story asChild name="Held posts, no lock yet"><Held {onback} view={{ ...view, locks: false, posts, flagged }} /></Story>
<Story asChild name="Held posts, no lock yet, owner">
  <Held {onback} view={{ ...view, owner: true, locks: false, posts, flagged }} />
</Story>
<Story asChild name="Held only what AI isn't sure about">
  <Held {onback} view={{ ...view, show: "posts", rows: [], flagged: { ...flagged, more: false } }} />
</Story>
<Story asChild name="Held only a flood">
  <Held
    {onback}
    view={{ ...view, show: "posts", rows: [], flagged: { posts: [], labels: [], floods: [flood], more: false } }}
  />
</Story>
<Story asChild name="Held names and lines">
  <Held {onback} view={{ ...view, show: "posts", rows: [], flagged: { posts: [], labels, floods: [], more: false } }} />
</Story>
<Story asChild name="Held names and lines, no lock yet">
  <Held
    {onback}
    view={{ ...view, locks: false, show: "posts", rows: [], flagged: { posts: [], labels, floods: [], more: false } }}
  />
</Story>
<Story asChild name="Held names and lines, no lock yet, owner">
  <Held
    {onback}
    view={{
      ...view,
      owner: true,
      locks: false,
      show: "posts",
      rows: [],
      flagged: { posts: [], labels, floods: [], more: false },
    }}
  />
</Story>
{#snippet named(
  sample: "saving" | "failed" | "left" | "down" | "kept" | "back" | "locked" | "waits" | "gone" | "done",
  label: FlaggedLabel,
)}<StaffPage title="Held" room="held" back="/staff/desk" phase="ready" {onback}>
    <LabelCard {label} now={view.now} owner={false} locks {sample} onask={() => {}} />
  </StaffPage>{/snippet}
<Story asChild name="Held pictures AI asks about"><Held {onback} view={onlyPictures} /></Story>
<Story asChild name="Held pictures AI asks about, no lock on posts yet">
  <Held {onback} view={{ ...onlyPictures, locks: false }} />
</Story>
<Story asChild name="Held take a picture down">
  <Held {onback} view={onlyPictures} sample={{ post: { why: "sexual", beside: "picture" } }} />
</Story>
<Story asChild name="Held lock a picture that is up">
  <Held {onback} view={onlyPictures} sample={{ post: { lock: "Pixel Fern's picture", picture: true } }} />
</Story>
<Story asChild name="LabelCard saving">{@render named("saving", label)}</Story>
<Story asChild name="LabelCard failed">{@render named("failed", labels[0]!)}</Story>
<Story asChild name="LabelCard left up">{@render named("left", label)}</Story>
<Story asChild name="LabelCard taken down">{@render named("down", label)}</Story>
<Story asChild name="LabelCard kept hidden">{@render named("kept", labels[0]!)}</Story>
<Story asChild name="LabelCard back">{@render named("back", labels[0]!)}</Story>
<Story asChild name="LabelCard locked">{@render named("locked", label)}</Story>
<Story asChild name="LabelCard locked, storage down">{@render named("waits", label)}</Story>
<Story asChild name="LabelCard gone">{@render named("gone", label)}</Story>
<Story asChild name="LabelCard address looked at">{@render named("done", labels[3]!)}</Story>
<Story asChild name="Held take a post down">
  <Held {onback} view={{ ...view, rows: [], flagged }} sample={{ post: { why: "scam" } }} />
</Story>
<Story asChild name="Held take a post down, no lock yet">
  <Held {onback} view={{ ...view, locks: false, rows: [], flagged }} sample={{ post: { why: "scam" } }} />
</Story>
<Story asChild name="Held take a post down, no lock yet, owner">
  <Held {onback} view={{ ...view, owner: true, locks: false, rows: [], flagged }} sample={{ post: { why: "scam" } }} />
</Story>
<Story asChild name="Held lock a post">
  <Held {onback} view={{ ...view, rows: [], flagged }} sample={{ post: { lock: "Written by Pebble" } }} />
</Story>
<Story asChild name="Held lock a post owner">
  <Held {onback} view={{ ...view, owner: true, rows: [], flagged }} sample={{ post: { lock: "Written by Pebble" } }} />
</Story>
<Story asChild name="FlaggedPosts saving">{@render asked("saving")}</Story>
<Story asChild name="FlaggedPosts failed">{@render asked("failed")}</Story>
<Story asChild name="FlaggedPosts limited">{@render asked("limited")}</Story>
<Story asChild name="FlaggedPosts left up">{@render asked("left")}</Story>
<Story asChild name="FlaggedPosts taken down">{@render asked("down")}</Story>
<Story asChild name="FlaggedPosts locked">{@render asked("locked")}</Story>
<Story asChild name="FlaggedPosts locked, storage down">{@render asked("waits")}</Story>
<Story asChild name="FlaggedPosts gone">{@render asked("gone")}</Story>
<Story asChild name="Held shown"><Held {onback} {view} sample={{ clear: true }} /></Story>
<Story asChild name="Held picture failed">
  <Held {onback} view={{ ...view, rows: [{ ...rows[1]!, picture: "data:image/png," }, rows[2]!] }} />
</Story>
<Story asChild name="Held picked"><Held {onback} {view} sample={{ picked: 2 }} /></Story>
<Story asChild name="Held keep out"><Held {onback} {view} sample={{ ask: "keep-out" }} /></Story>
<Story asChild name="Held keep out owner">
  <Held {onback} view={{ ...view, owner: true }} sample={{ ask: "keep-out" }} />
</Story>
<Story asChild name="Held keep many out"><Held {onback} {view} sample={{ ask: "keep-out", picked: 3 }} /></Story>
<Story asChild name="Held show many"><Held {onback} {view} sample={{ ask: "show", picked: 3 }} /></Story>
<Story asChild name="Held lock"><Held {onback} {view} sample={{ ask: "lock" }} /></Story>
<Story asChild name="Held lock owner"><Held {onback} view={{ ...view, owner: true }} sample={{ ask: "lock" }} /></Story>
<Story asChild name="Held your own"><Held {onback} view={own("other")} /></Story>
<Story asChild name="Held your own alone"><Held {onback} view={own("alone")} sample={{ ask: "show" }} /></Story>
<Story asChild name="Held results"><Held {onback} {view} sample={{ results: ["no_file", "gone", "failed"] }} /></Story>
<Story asChild name="Held kept">
  <Held {onback} view={{ ...view, rows: [...rows, long] }} sample={{ said: "Kept out. We told them why." }} />
</Story>
<Story asChild name="Held long"><Held {onback} view={{ ...view, rows: [long, rows[0]!] }} /></Story>
<Story asChild name="Held empty"><Held {onback} view={{ ...view, rows: [] }} /></Story>
<Story asChild name="Held loading"><Held {onback} {view} sample={{ phase: "loading" }} /></Story>
<Story asChild name="Held failed"><Held {onback} {view} sample={{ phase: "failed" }} /></Story>
<Story asChild name="Held more failed">
  <Held {onback} view={{ ...view, next: "more" }} sample={{ phase: "more-failed" }} />
</Story>
