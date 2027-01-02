<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    ChildSafety,
    ChildSafetyCase,
    Desk,
    PutUpPictures,
    StaffPage,
    StaffShell,
    type BanAsk,
    type CaseList,
    type CaseView,
    type HoldRow,
    type PutUp,
    type Shell,
    type Standing,
  } from "../features/staff/staff.browser.ts";
  // A plain picture of a game stands in for the locked one, everywhere.
  import picture from "../../tests/support/sample-game/0.jpg";
  import clip from "./clips/wide.mp4";
  const { Story } = defineMeta({ title: "Staff" });
  const now = Date.parse("2026-12-22T18:00Z"),
    onback = () => {};
  const row = {
    kind: "photo",
    name: "Sample Person",
    lockedAt: "2026-12-22T15:00:00Z",
    reportedAt: null,
    notHarmAt: null,
  } as const;
  const list: CaseList = {
    now,
    rows: [
      { ...row, id: "first", lockedAt: "2026-12-20T09:00:00Z" },
      { ...row, id: "second", kind: "banner", name: "Bartholomew Featherstonehaugh-Cholmondeley" },
      { ...row, id: "same-day", lockedAt: "2026-12-20T10:30:00Z" },
      { ...row, id: "third", reportedAt: "2026-12-19T12:00:00Z" },
      { ...row, id: "fourth", name: null, notHarmAt: "2026-12-18T12:00:00Z" },
    ],
  };
  const signIn = { ip: "192.0.2.61", from: "Phone", at: "2026-12-20T15:58:11Z", seen: "2026-12-22T14:41:09Z" };
  const standing: Standing = {
    next: "warning",
    onStaff: false,
    strikes: [],
    holds: [],
    hold: null,
    ask: null,
    bans: "ask",
  };
  const facts = {
    name: row.name,
    handle: "sampleperson",
    phone: "+12025550123",
    paidWith: null,
    adultOn: "2030-04-02",
    country: "US",
    region: "OH",
    joined: "2026-11-02T10:15:00Z",
    signIns: [
      signIn,
      { ...signIn, ip: null, from: "Computer", at: "2026-11-02T10:15:00Z", seen: "2026-12-01T08:00:00Z" },
    ],
  };
  const view: CaseView = {
    ...row,
    id: "first",
    now,
    standing,
    uploaderId: "s".repeat(24),
    wasUp: true,
    sentAt: "2026-12-22T14:41:07Z",
    type: "jpg",
    moving: false,
    byAi: false,
    lockedBy: "Ava",
    reportedBy: null,
    reportNumber: null,
    facts,
    clearsAt: null,
    pageGone: false,
    post: null,
  };
  const wrong: CaseView = { ...view, notHarmAt: "2026-12-20T17:00:00Z", clearsAt: "2026-12-27T17:00:00Z" };
  const told: CaseView = { ...view, reportedAt: "2026-12-22T17:00:00Z", reportedBy: "Ava", reportNumber: "123456789" };
  // Our AI locked what somebody wrote. Plain words stand in for it.
  const place = { game: "Moon Hop", address: "/g/moon-hop/talks/sampletalk", answers: "Where is the last coin?" };
  const post: CaseView = {
    ...view,
    kind: "words",
    type: "txt",
    byAi: true,
    lockedBy: null,
    facts: { ...facts, post: place },
    post: { kind: "reply", back: "up" },
  };
  // What somebody called themselves. Our AI hides a name, and never a page's address.
  const label = (kind: "name" | "handle"): CaseView => ({
    ...post,
    post: { kind, back: kind === "name" ? "up" : "stays" },
    facts: { ...facts, post: { game: "", address: "/@pebble", answers: null } },
  });
  // It was changed before our AI could hide it.
  const older: CaseView = {
    ...post,
    wasUp: false,
    post: { kind: "review", back: "edited" },
    facts: { ...facts, post: { ...place, address: "/g/moon-hop/reviews", answers: null } },
  };
  const fan: CaseView = {
    ...view,
    kind: "fan_clip",
    destination: "shown",
    type: "webm",
    facts: { ...facts, post: { game: "Moon Hop", address: "/c/sampleclip", answers: null } },
  };
  const stream: CaseView = {
    ...view,
    kind: "words",
    stream: true,
    destination: "taken_down",
    type: "txt",
    facts: {
      ...facts,
      post: { game: "Moon Hop", address: "/c/samplestream", answers: "twitch\nsampleperson\n2026-12-22T14:41:07Z" },
    },
  };
  // A game's clip, which goes back in its game and never to Held.
  const ofGame: CaseView = {
    ...view,
    kind: "clip",
    type: "mp4",
    facts: { ...facts, post: { game: "Moon Hop", address: "/g/moon-hop", answers: null } },
  };
  // Its owner took it away while our AI looked at it, so it never goes back. Of the clip that was gone, the pictures our AI was sent are left.
  const away = (of: CaseView, taken: "kept" | "lost", type = of.type): CaseView => ({
    ...of,
    type,
    byAi: true,
    lockedBy: null,
    pageGone: true,
    facts: { ...of.facts!, taken },
  });
  const wrote = "I found the last coin.\nIt is behind the waterfall, on the left.";
  const ask: BanAsk = {
    id: "k".repeat(24),
    kind: "ban",
    about: { id: view.uploaderId, name: row.name },
    by: "Ava",
    mine: true,
    reason: "child_safety",
    why: "I reported it today.",
    at: "2026-12-22T17:30:00Z",
    seat: "own",
  };
  const gone: HoldRow = { id: "h1", reason: "child_safety", at: "2026-12-22T17:45:00Z", until: null, state: "now" };
  const bare: CaseView = {
    ...view,
    moving: true,
    lockedBy: null,
    sentAt: null,
    wasUp: false,
    facts: { ...facts, handle: null, phone: null, adultOn: null, country: null, region: null, signIns: [] },
  };
  const up: PutUp[] = [
    { kind: "photo", key: "photos/0000000000000001.jpg" },
    { kind: "banner", key: "pages/banners/0000000000000001.jpg" },
  ];
  const shell: Shell = {
    name: "Ava",
    photo: null,
    job: "owner",
    firstWeek: false,
    ticked: false,
    unreported: { count: 2, since: "2026-12-20T09:00:00Z", now },
    rooms: (["desk", "child_safety", "find", "owner", "games", "reports", "held", "record"] as const).map(id => ({
      id,
      href: "#" + id,
    })),
  };
</script>

<Story asChild name="ChildSafety list"><ChildSafety {onback} view={list} /></Story>
<Story asChild name="ChildSafety empty"><ChildSafety {onback} view={{ now, rows: [] }} /></Story>
<Story asChild name="ChildSafety case"><ChildSafetyCase {onback} {view} /></Story>
<Story asChild name="ChildSafety case little known"><ChildSafetyCase {onback} view={bare} /></Story>
<Story asChild name="ChildSafety case shown"><ChildSafetyCase {onback} {view} sample={{ picture }} /></Story>
<Story asChild name="ChildSafety case sure">
  <ChildSafetyCase {onback} {view} sample={{ ask: "report", number: "123456789" }} />
</Story>
<Story asChild name="ChildSafety case not harm">
  <ChildSafetyCase {onback} {view} sample={{ picture, ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety case not harm, account gone">
  <ChildSafetyCase {onback} view={{ ...view, standing: null, pageGone: true }} sample={{ picture, ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety case failed">
  <ChildSafetyCase
    {onback}
    {view}
    sample={{ number: "123456789", failed: "We couldn’t confirm your decision. Try again." }}
  />
</Story>
<Story asChild name="ChildSafety case reported"><ChildSafetyCase {onback} view={told} /></Story>
<Story asChild name="ChildSafety case closing">
  <ChildSafetyCase {onback} view={told} sample={{ close: { typed: "I reported it today." } }} />
</Story>
<Story asChild name="ChildSafety case closing alone">
  <ChildSafetyCase
    {onback}
    view={{ ...told, standing: { ...standing, bans: "alone" } }}
    sample={{ close: { says: "Say why first." } }}
  />
</Story>
<Story asChild name="ChildSafety case asked">
  <ChildSafetyCase {onback} view={{ ...told, standing: { ...standing, bans: null, ask } }} />
</Story>
<Story asChild name="ChildSafety case gone">
  <ChildSafetyCase {onback} view={{ ...told, standing: { ...standing, bans: null, holds: [gone], hold: gone } }} />
</Story>
<Story asChild name="ChildSafety case number typed">
  <ChildSafetyCase {onback} {view} sample={{ number: "123456789" }} />
</Story>
<Story asChild name="ChildSafety case not cleared yet"><ChildSafetyCase {onback} view={wrong} /></Story>
<Story asChild name="ChildSafety case reported late">
  <ChildSafetyCase {onback} view={wrong} sample={{ ask: "report", number: "123456789" }} />
</Story>
<Story asChild name="ChildSafety case kept from before">
  <ChildSafetyCase {onback} view={{ ...wrong, clearsAt: null }} />
</Story>
<Story asChild name="ChildSafety case closed">
  <ChildSafetyCase
    {onback}
    view={{ ...wrong, name: null, facts: null, notHarmAt: "2026-12-10T17:00:00Z", clearsAt: "2026-12-17T17:00:00Z" }}
  />
</Story>
<Story asChild name="ChildSafety fan clip not harm">
  <ChildSafetyCase {onback} view={fan} sample={{ picture: clip, ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety fan clip deleted">
  <ChildSafetyCase {onback} view={{ ...fan, destination: "deleted", pageGone: true }} />
</Story>
<Story asChild name="ChildSafety stream taken down">
  <ChildSafetyCase {onback} view={stream} sample={{ wrote: stream.facts?.post?.answers ?? "", ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety clip"><ChildSafetyCase {onback} view={ofGame} /></Story>
<Story asChild name="ChildSafety clip shown">
  <ChildSafetyCase {onback} view={ofGame} sample={{ picture: clip }} />
</Story>
<Story asChild name="ChildSafety clip not harm">
  <ChildSafetyCase {onback} view={ofGame} sample={{ picture: clip, ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety game picture not harm, no place">
  <ChildSafetyCase
    {onback}
    view={{ ...ofGame, kind: "game_picture", type: "jpg", pageGone: true }}
    sample={{ picture, ask: "not-harm" }}
  />
</Story>
<Story asChild name="ChildSafety clip reported late">
  <ChildSafetyCase
    {onback}
    view={{ ...ofGame, notHarmAt: wrong.notHarmAt, clearsAt: wrong.clearsAt }}
    sample={{ ask: "report", number: "123456789" }}
  />
</Story>
<Story asChild name="ChildSafety taken away"><ChildSafetyCase {onback} view={away(view, "kept")} /></Story>
<Story asChild name="ChildSafety taken away not harm">
  <ChildSafetyCase {onback} view={away(view, "kept")} sample={{ picture, ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety stills"><ChildSafetyCase {onback} view={away(ofGame, "kept", "stills")} /></Story>
<Story asChild name="ChildSafety stills shown">
  <ChildSafetyCase {onback} view={away(ofGame, "kept", "stills")} sample={{ picture: [picture, picture, picture] }} />
</Story>
<Story asChild name="ChildSafety nothing left"><ChildSafetyCase {onback} view={away(ofGame, "lost")} /></Story>
<Story asChild name="ChildSafety nothing left not harm">
  <ChildSafetyCase {onback} view={away(ofGame, "lost")} sample={{ ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety post"><ChildSafetyCase {onback} view={post} /></Story>
<Story asChild name="ChildSafety post a person locked">
  <ChildSafetyCase {onback} view={{ ...post, byAi: false, lockedBy: "Rae" }} />
</Story>
<Story asChild name="ChildSafety post shown"><ChildSafetyCase {onback} view={post} sample={{ wrote }} /></Story>
<Story asChild name="ChildSafety post not harm">
  <ChildSafetyCase {onback} view={post} sample={{ wrote, ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety post put back up">
  <ChildSafetyCase {onback} view={post} sample={{ answer: "up" }} />
</Story>
<Story asChild name="ChildSafety post not harm, hidden for more">
  <ChildSafetyCase
    {onback}
    view={{ ...post, post: { kind: "talk", back: "down" } }}
    sample={{ wrote, ask: "not-harm" }}
  />
</Story>
<Story asChild name="ChildSafety post not harm, changed">
  <ChildSafetyCase {onback} view={older} sample={{ wrote, ask: "not-harm" }} />
</Story>
<Story asChild name="ChildSafety post not harm, says it again">
  <ChildSafetyCase
    {onback}
    view={{ ...older, post: { kind: "review", back: "stays" } }}
    sample={{ wrote, ask: "not-harm" }}
  />
</Story>
<Story asChild name="ChildSafety post not harm, deleted">
  <ChildSafetyCase
    {onback}
    view={{ ...post, post: { kind: "answer", back: "kept" } }}
    sample={{ wrote, ask: "not-harm" }}
  />
</Story>
<Story asChild name="ChildSafety name"><ChildSafetyCase {onback} view={label("name")} sample={{ wrote }} /></Story>
<Story asChild name="ChildSafety address">
  <ChildSafetyCase {onback} view={label("handle")} sample={{ wrote: "meet-me" }} />
</Story>
<Story asChild name="ChildSafety post reported">
  <ChildSafetyCase
    {onback}
    view={{ ...post, reportedAt: told.reportedAt, reportedBy: told.reportedBy, reportNumber: told.reportNumber }}
  />
</Story>
<Story asChild name="ChildSafety post reported late">
  <ChildSafetyCase
    {onback}
    view={{ ...post, notHarmAt: wrong.notHarmAt, clearsAt: wrong.clearsAt }}
    sample={{ ask: "report", number: "123456789" }}
  />
</Story>
<Story asChild name="ChildSafety post reported late, changed">
  <ChildSafetyCase
    {onback}
    view={{ ...older, notHarmAt: wrong.notHarmAt, clearsAt: wrong.clearsAt }}
    sample={{ ask: "report", number: "123456789" }}
  />
</Story>
{#snippet putUp(sample?: { ask?: PutUp["kind"]; locked?: PutUp["kind"]; failed?: PutUp["kind"] }, owner = false)}
  <StaffPage title="Look up" room="find" back="/staff/find" phase="ready" {onback} blocked={!!sample?.ask}>
    <p>Sample Person</p>
    {#snippet side()}<PutUpPictures
        at={{ room: "find", account: "sample-account" }}
        name="Sample Person"
        {owner}
        pictures={up}
        sample={{ ...sample, src: picture }}
      />{/snippet}
  </StaffPage>
{/snippet}
<Story asChild name="ChildSafety put up">{@render putUp()}</Story>
<Story asChild name="ChildSafety put up lock">{@render putUp({ ask: "photo" })}</Story>
<Story asChild name="ChildSafety put up lock owner">{@render putUp({ ask: "banner" }, true)}</Story>
<Story asChild name="ChildSafety put up locked">{@render putUp({ locked: "photo", failed: "banner" })}</Story>
<Story asChild name="ChildSafety to report">
  <StaffShell view={shell} current="desk">
    <Desk
      view={shell}
      desk={{ now: shell.unreported!.now, rows: [], asks: [], rest: null, solo: false, away: null, watch: null }}
    />
  </StaffShell>
</Story>
