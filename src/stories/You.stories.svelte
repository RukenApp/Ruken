<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { LibraryScreen, MarkList, OwnedScreen, YouScreen, YourFeed } from "../features/you/you.browser.ts";
  import AppShell from "../lib/ui/AppShell.svelte";
  import poster from "./orbit-banner.svg";
  const { Story } = defineMeta({ title: "Accounts/Settings/You" });
  const now = new Date("2026-12-19T12:00:00Z");
  const orbit = { name: "Orbit Hop", slug: "orbit-hop", poster, seconds: 7200, lastPlayed: now };
  const moss = { ...orbit, name: "Moss Runner", slug: "moss-runner", seconds: 1200 };
  const recent = [orbit, moss];
  const library = {
    now,
    played: [...recent, { ...orbit, name: "Night Lap", slug: null, poster: null }],
    wishlist: [
      { ...orbit, release: new Date("2027-01-30T15:00:00Z") },
      { ...moss, release: null },
    ],
    playtests: [
      { ...orbit, invited: true },
      { ...moss, invited: false },
    ],
  };
  const bought = {
    now,
    older: false,
    rows: [
      { id: "1", name: "Moss Pass", kind: "pass" as const, boughtAt: new Date("2026-11-02T12:00:00Z"), game: moss },
      {
        id: "2",
        name: "The Cellar",
        kind: "keep" as const,
        boughtAt: new Date("2026-10-14T12:00:00Z"),
        game: { ...orbit, name: "Tiny Tavern", poster: null },
      },
      {
        id: "3",
        name: "Night Lap Soundtrack",
        kind: "keep" as const,
        boughtAt: new Date("2025-09-03T12:00:00Z"),
        game: { name: "Night Lap", slug: null, poster: null },
      },
      {
        id: "4",
        name: "Twelve More Levels And A Hat For My Frog",
        kind: "keep" as const,
        boughtAt: new Date("2025-08-01T12:00:00Z"),
        game: { ...moss, name: "The Very Long Road Around The Quiet Lake" },
      },
    ],
  };
  const studios = [
    { id: "s1", name: "Pixel Fern", handle: "pixelfern", photo: poster, listed: true, owner: true },
    {
      id: "s2",
      name: "The Very Long Road Games Company",
      handle: "theverylongroad",
      photo: null,
      listed: true,
      owner: true,
    },
    { id: "s3", name: "Night Lap", handle: "nightlap", photo: null, listed: true, owner: false },
    { id: "s4", name: "Quiet Lake", handle: "quietlake", photo: null, listed: false, owner: true },
  ];
  const chips = [
    { id: "1", name: "Jumping games", direction: "more" as const },
    { id: "2", name: "Racing", direction: "less" as const },
  ];
</script>

<Story asChild name="YouScreen">
  <AppShell>
    <div class="page"><YouScreen visit={() => undefined} {recent} count={4} maker owned={{ count: 2 }} /></div>
  </AppShell>
</Story>
<Story asChild name="YouScreen with studios">
  <AppShell>
    <div class="page">
      <YouScreen visit={() => undefined} {recent} count={4} maker={false} owned={{ count: 2 }} {studios} />
    </div>
  </AppShell>
</Story>
<Story asChild name="YouScreen studios not read">
  <AppShell>
    <div class="page">
      <YouScreen visit={() => undefined} {recent} count={4} maker={false} owned={{ count: 2 }} studios={null} />
    </div>
  </AppShell>
</Story>
<Story asChild name="LibraryScreen Played"><AppShell><LibraryScreen {...library} /></AppShell></Story>
<Story asChild name="LibraryScreen Wishlist">
  <AppShell><LibraryScreen {...library} initial="wishlist" /></AppShell>
</Story>
<Story asChild name="LibraryScreen Playtests">
  <AppShell><LibraryScreen {...library} initial="playtests" /></AppShell>
</Story>
<Story asChild name="LibraryScreen empty"><AppShell><LibraryScreen {...library} played={[]} /></AppShell></Story>
<Story asChild name="OwnedScreen"><AppShell><OwnedScreen {...bought} /></AppShell></Story>
<Story asChild name="OwnedScreen empty"><AppShell><OwnedScreen {now} rows={[]} older={false} /></AppShell></Story>
<Story asChild name="OwnedScreen some for later"><AppShell><OwnedScreen {...bought} older /></AppShell></Story>
<Story asChild name="OwnedScreen all for later"><AppShell><OwnedScreen {now} rows={[]} older /></AppShell></Story>
<Story asChild name="OwnedScreen loading"><AppShell><OwnedScreen {...bought} load="loading" /></AppShell></Story>
<Story asChild name="OwnedScreen failed"><AppShell><OwnedScreen {...bought} load="failed" /></AppShell></Story>
<Story asChild name="YouScreen owned without a number">
  <AppShell>
    <div class="page">
      <YouScreen visit={() => undefined} {recent} count={2} maker={false} owned={{ count: null }} />
    </div>
  </AppShell>
</Story>
<Story asChild name="YouScreen nothing to buy yet">
  <AppShell>
    <div class="page"><YouScreen visit={() => undefined} {recent} count={2} maker={false} owned={null} /></div>
  </AppShell>
</Story>
<Story asChild name="MarkList Sent">
  <AppShell><MarkList tab="sent" games={recent.map(game => ({ ...game, friends: 3 }))} /></AppShell>
</Story>
<Story asChild name="MarkList empty"><AppShell><MarkList tab="reposts" games={[]} /></AppShell></Story>
<Story asChild name="YourFeed"><AppShell><YourFeed {chips} personal parent={null} /></AppShell></Story>
<Story asChild name="YourFeed waiting">
  <AppShell><YourFeed chips={[]} personal={false} parent="waiting" /></AppShell>
</Story>
<Story asChild name="YourFeed empty"><AppShell><YourFeed chips={[]} personal parent={null} /></AppShell></Story>

<Story asChild name="YouScreen empty">
  <AppShell>
    <div class="page">
      <YouScreen visit={() => undefined} recent={[]} count={0} maker={false} owned={{ count: 0 }} />
    </div>
  </AppShell>
</Story>
<Story asChild name="LibraryScreen failed"><AppShell><LibraryScreen {...library} load="failed" /></AppShell></Story>
<Story asChild name="YourFeed saving">
  <AppShell><YourFeed {chips} personal parent={null} shown="saving" /></AppShell>
</Story>
<Story asChild name="YourFeed failed">
  <AppShell><YourFeed {chips} personal parent={null} shown="failed" /></AppShell>
</Story>
<Story asChild name="YourFeed starting-fresh">
  <AppShell><YourFeed {chips} personal parent={null} shown="starting-fresh" /></AppShell>
</Story>
<Story asChild name="YourFeed fresh">
  <AppShell><YourFeed {chips} personal parent={null} shown="fresh" /></AppShell>
</Story>
<Story asChild name="YourFeed undoing">
  <AppShell><YourFeed {chips} personal parent={null} shown="undoing" /></AppShell>
</Story>

<style>
  .page {
    padding-inline: var(--edge);
  }
</style>
