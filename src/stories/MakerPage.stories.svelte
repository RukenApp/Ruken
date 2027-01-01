<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import {
    MakerPageScreen,
    type MakerPage,
    type PersonTab,
    type PersonList,
  } from "../features/profiles/profiles.browser.ts";
  import Toast from "../lib/ui/Toast.svelte";
  import { words as copy } from "../lib/words/actions/en.ts";
  import { words as people } from "../lib/words/people/en.ts";
  import PageColours from "../lib/ui/PageColours.svelte";
  import { MarkGrid, OwnLibrary } from "../features/you/you.browser.ts";
  import look from "./wada-2.json";
  import photo from "./clips/ladder/maker-photo.jpg";
  import poster from "./clips/ladder/tall/poster.jpg";
  import shot from "../../tests/support/sample-game/0.jpg";

  const { Story } = defineMeta({ title: "Profiles/MakerPage" });
  const details = {
    banner: null,
    photo,
    oneLine: "Small games for short breaks.",
    links: [
      { id: "web", title: "My website", gameOn: null },
      { id: "steam", title: "Star Quest", gameOn: "Steam" },
    ],
    social: [
      { id: "tube", title: "YouTube", site: "youtube" as const },
      { id: "chat", title: "Discord", site: "discord" as const },
    ],
  };
  const profile: MakerPage = {
    kinds: ["member", "maker"],
    restricted: false,
    sections: ["links", "activity", "reposts", "reviews", "games"],
    relation: "none",
    privacy: "open",
    counts: { followers: 210, following: 83, reviews: 2 },
    noindex: false,
    state: "ready",
    name: "Pixel Fern",
    handle: "pixelfern",
    own: false,
    edits: true,
    signedIn: true,
    look: null,
    details,
    games: [
      { name: "Orbit Hop", slug: "orbit-hop", poster },
      { name: "Mossy Maze", slug: "mossy-maze", poster: shot },
    ],
  };
  const held: MakerPage = {
    ...profile,
    own: true,
    relation: "self",
    details: { ...details, banner: shot, checks: { photo: { state: "held" }, banner: { state: "held" } } },
  };
  const refused: MakerPage = {
    ...held,
    details: {
      ...details,
      checks: { photo: { state: "refused", reason: "other" }, banner: { state: "refused", reason: "copied" } },
    },
  };
  const heldLinks: MakerPage = {
    ...profile,
    own: true,
    relation: "self",
    details: {
      ...details,
      links: [
        ...details.links,
        { id: "short", title: "My shop", gameOn: null, check: { state: "held" } },
        { id: "bad", title: "Free coins", gameOn: null, check: { state: "refused", reason: "scam" } },
      ],
    },
  };
  const team = [
    { handle: "mia", name: "Mia", photo },
    { handle: "leo", name: "Leo", photo: null },
    { handle: "themossyfrogsandlanterns", name: "Themossyfrogsandlanternsstudioofthenorth", photo: null },
  ];
  const longName = "PixelFernTheGreatGameMaker2026";
  const member: MakerPage = {
    ...profile,
    kinds: ["member"],
    games: [],
    noindex: true,
    name: "Fern",
    handle: "fern",
    details: { ...details, links: [], social: [] },
  };
  // profile.html#player.creator.tclips, with Slice 7's single page.
  const clips = ["Moss Runner", "Frog Inn", "Neon Drift", "Moss Runner"].map((name, i) => ({
    id: ("clip" + i).padEnd(24, "x"),
    name,
    poster: i % 2 ? poster : shot,
    state: null,
    watched: [2310, 840, 1100, 310][i]!,
  }));
  const creator: MakerPage = { ...member, fanClips: { own: false, canPost: false, clips } };
  const linked: NonNullable<MakerPage["channels"]> = [
    { place: "kick", name: "rosaplays", href: "https://example.test/kick/rosaplays", live: null },
    { place: "twitch", name: "rosaplays", href: "https://example.test/twitch/rosaplays", live: null },
  ];
  const streaming: MakerPage = {
    ...creator,
    channels: [{ ...linked[0]!, live: { post: "live".padEnd(24, "x"), game: "Moss Runner" } }, linked[1]!],
  };
  const mine: MakerPage = {
    ...member,
    own: true,
    relation: "self",
    fanClips: {
      own: true,
      canPost: true,
      clips: [
        { ...clips[0]!, state: "shown" },
        { ...clips[1]!, state: "waiting", poster: null },
        { ...clips[2]!, state: "checking", poster: null },
        { ...clips[3]!, state: "hidden" },
      ],
    },
  };
  function friend(long: boolean): MakerPage {
    const name = long ? "MossRunner".repeat(6) : "Moss Runner";
    return {
      ...member,
      relation: "friend",
      activity: [
        { kind: "playing", name, slug: "moss-runner", poster: shot },
        { kind: "played", name: "Neon Drift", slug: "neon-drift", poster },
        {
          kind: "earned",
          name: "Tiny Tavern",
          title: long ? longName.repeat(3) : "Last call",
          slug: "tiny-tavern",
          poster: shot,
        },
      ],
    };
  }
  const empty = async () => ({ items: [], next: null });
  const ready = async (tab: PersonTab) => ({
    items: profile.games.map(game =>
      tab === "reposts" ? game : { ...game, review: { stars: 5, text: "Great for a short break." } },
    ),
    next: null,
  });
  const failed = async () => {
    throw new Error();
  };
  const loading = () => new Promise<PersonList>(() => {});
</script>

{#snippet library()}<OwnLibrary
    recent={profile.games.map(game => ({ ...game, seconds: 7200 }))}
    count={12}
    maker={false}
    owned={{ count: 2 }}
  />{/snippet}
{#snippet saved()}<MarkGrid tall tab="saved" games={profile.games.map(game => ({ ...game, friends: 0 }))} />{/snippet}
{#snippet liked()}<MarkGrid tall tab="liked" games={[]} />{/snippet}
<Story asChild name="links top">
  <PageColours look={null}><MakerPageScreen read={empty} {profile} /></PageColours>
</Story>
<Story asChild name="games top">
  <MakerPageScreen read={empty} profile={{ ...profile, details: { ...details, links: [], social: [] } }} />
</Story>
<Story asChild name="your own, with a studio to use">
  <MakerPageScreen read={empty} profile={{ ...profile, own: true, relation: "self" }} onswitch={() => undefined} />
</Story>
<Story asChild name="your own as a studio, for someone who can edit">
  <PageColours {look}>
    <MakerPageScreen
      read={empty}
      profile={{ ...profile, own: true, edits: false, relation: "self", look, name: longName }}
      onswitch={() => undefined}
      mine={{ saved: { label: "Saved", list: saved }, liked: { label: "Liked", list: liked } }}
    />
  </PageColours>
</Story>
<Story asChild name="a studio's team"><MakerPageScreen read={empty} {profile} {team} /></Story>
<Story asChild name="a studio's team Wada">
  <PageColours {look}><MakerPageScreen read={empty} profile={{ ...profile, look }} {team} /></PageColours>
</Story>
<Story asChild name="PageColours Wada">
  <PageColours {look}><MakerPageScreen read={empty} profile={{ ...profile, look }} /></PageColours>
</Story>
<Story asChild name="own page">
  <MakerPageScreen read={empty} profile={{ ...profile, own: true, relation: "self" }} />
</Story>
<Story asChild name="your own page">
  <MakerPageScreen
    read={ready}
    profile={{ ...member, own: true, relation: "self", details: { ...member.details!, banner: shot } }}
    mine={{
      library: { label: "Library", list: library },
      saved: { label: "Saved", list: saved },
      liked: { label: "Liked", list: liked },
    }}
  />
</Story>
<Story asChild name="your own page, a maker">
  <MakerPageScreen
    read={ready}
    profile={{ ...profile, own: true, relation: "self" }}
    mine={{
      library: { label: "Library", list: library },
      saved: { label: "Saved", list: saved },
      liked: { label: "Liked", list: liked },
    }}
  />
</Story>
<Story asChild name="your own page, a maker and creator">
  <MakerPageScreen
    read={ready}
    profile={{ ...profile, own: true, relation: "self", fanClips: mine.fanClips }}
    mine={{
      library: { label: "Library", list: library },
      saved: { label: "Saved", list: saved },
      liked: { label: "Liked", list: liked },
    }}
  />
</Story>
<Story asChild name="a maker without games to show">
  <MakerPageScreen read={ready} profile={{ ...profile, games: [] }} />
</Story>
<Story asChild name="own pictures being checked"><MakerPageScreen read={empty} profile={held} /></Story>
<Story asChild name="own pictures being checked Wada">
  <PageColours {look}><MakerPageScreen read={empty} profile={{ ...held, look }} /></PageColours>
</Story>
<Story asChild name="own pictures refused"><MakerPageScreen read={empty} profile={refused} /></Story>
<Story asChild name="own pictures refused Wada">
  <PageColours {look}><MakerPageScreen read={empty} profile={{ ...refused, look }} /></PageColours>
</Story>
<Story asChild name="own links being checked and refused"><MakerPageScreen read={empty} profile={heldLinks} /></Story>
<Story asChild name="own links being checked and refused Wada">
  <PageColours {look}><MakerPageScreen read={empty} profile={{ ...heldLinks, look }} /></PageColours>
</Story>
<Story asChild name="pmenu open"><MakerPageScreen read={empty} {profile} initial="menu" /></Story>
<Story asChild name="report rest"><MakerPageScreen read={empty} {profile} initial="report" phase="rest" /></Story>
<Story asChild name="report filled">
  <MakerPageScreen
    read={empty}
    {profile}
    initial="report"
    phase="rest"
    existing={{ reason: "other", note: "Their links go to a fake shop." }}
  />
</Story>
<Story asChild name="report saved"><MakerPageScreen read={empty} {profile} initial="report" phase="thanks" /></Story>
<Story asChild name="report failed">
  <MakerPageScreen read={empty} {profile} initial="report" phase="failed" existing={{ reason: "scam", note: null }} />
</Story>
<Story asChild name="under 18">
  <MakerPageScreen read={empty} profile={{ ...profile, privacy: "friends", details: null }} />
</Story>
<Story asChild name="one game">
  <MakerPageScreen
    read={empty}
    profile={{ ...profile, privacy: "friends", details: null, games: profile.games.slice(0, 1) }}
  />
</Story>
<Story asChild name="pgone missing"><MakerPageScreen read={empty} profile={{ state: "gone" }} /></Story>
<Story asChild name="Maker follow"><MakerPageScreen read={empty} {profile} /></Story>
<Story asChild name="Maker follow failed">
  <MakerPageScreen read={empty} {profile}>
    {#snippet feedback()}<Toast stays kind="failed" message={copy.failed} />{/snippet}
  </MakerPageScreen>
</Story>
<Story asChild name="Maker follow undo">
  <MakerPageScreen read={empty} {profile}>
    {#snippet feedback()}<Toast stays kind="undo" message={copy.unfollowed("Pixel Fern Studio")} />{/snippet}
  </MakerPageScreen>
</Story>
<Story asChild name="Maker following Wada">
  <PageColours {look}><MakerPageScreen read={empty} profile={{ ...profile, look }} following /></PageColours>
</Story>
<Story asChild name="player open"><MakerPageScreen profile={member} read={ready} /></Story>
<Story asChild name="player friends only">
  <MakerPageScreen profile={{ ...member, details: null, privacy: "friends" }} />
</Story>
<Story asChild name="player hidden">
  <MakerPageScreen profile={{ ...member, own: true, relation: "self", privacy: "hidden" }} read={ready} />
</Story>
<Story asChild name="own page taken down by Ruken">
  <MakerPageScreen
    profile={{ ...member, own: true, relation: "self", privacy: "hidden", takenDown: "copied" }}
    read={ready}
  />
</Story>
<Story asChild name="player loading" tags={["display"]}><MakerPageScreen profile={{ state: "loading" }} /></Story>
<Story asChild name="player failed"><MakerPageScreen profile={{ state: "failed" }} /></Story>
<Story asChild name="player reposts ready"><MakerPageScreen profile={member} tab="reposts" read={ready} /></Story>
<Story asChild name="player reposts empty"><MakerPageScreen profile={member} tab="reposts" read={empty} /></Story>
<Story asChild name="player reposts failed"><MakerPageScreen profile={member} tab="reposts" read={failed} /></Story>
<Story asChild name="player reposts loading"><MakerPageScreen profile={member} tab="reposts" read={loading} /></Story>
<Story asChild name="player reviews ready"><MakerPageScreen profile={member} tab="reviews" read={ready} /></Story>
<Story asChild name="player reviews empty"><MakerPageScreen profile={member} tab="reviews" read={empty} /></Story>
<Story asChild name="player reviews failed"><MakerPageScreen profile={member} tab="reviews" read={failed} /></Story>
<Story asChild name="player reviews loading"><MakerPageScreen profile={member} tab="reviews" read={loading} /></Story>
<Story asChild name="banner and custom order">
  <MakerPageScreen
    read={ready}
    profile={{ ...profile, details: { ...details, banner: shot }, sections: ["games", "reviews", "reposts", "links"] }}
  />
</Story>
<Story asChild name="person member menu"><MakerPageScreen profile={member} read={empty} initial="menu" /></Story>
<Story asChild name="person block">
  <MakerPageScreen profile={member} read={empty} initial="menu" menuState="block" />
</Story>
<Story asChild name="person maker block">
  <MakerPageScreen {profile} read={empty} initial="menu" menuState="block" />
</Story>
<Story asChild name="person block long">
  <MakerPageScreen profile={{ ...profile, name: longName }} read={empty} initial="menu" menuState="block" />
</Story>
<Story asChild name="person toast">
  <MakerPageScreen profile={{ ...profile, name: longName, relation: "muted" }} read={empty}>
    {#snippet feedback()}<Toast
        stays
        kind="undo"
        message={people.toast.muted(longName) + " " + people.menu.makerMute}
      />{/snippet}
  </MakerPageScreen>
</Story>
<Story asChild name="person saving"><MakerPageScreen {profile} read={empty} initial="menu" menuState="saving" /></Story>
<Story asChild name="person failed"><MakerPageScreen {profile} read={empty} initial="menu" menuState="failed" /></Story>
<Story asChild name="person muted"><MakerPageScreen profile={{ ...member, relation: "muted" }} read={ready} /></Story>
<Story asChild name="person blocked">
  <MakerPageScreen profile={{ ...member, relation: "blocked", details: null, sections: [] }} />
</Story>
<Story asChild name="report mute too">
  <MakerPageScreen profile={member} read={empty} initial="report" phase="rest" />
</Story>
<Story asChild name="player friend"><MakerPageScreen profile={friend(false)} following read={ready} /></Story>
<Story asChild name="player friend long"><MakerPageScreen profile={friend(true)} following read={ready} /></Story>
<Story asChild name="fan clips"><MakerPageScreen profile={creator} read={ready} /></Story>
<Story asChild name="fan clips own"><MakerPageScreen profile={mine} read={ready} /></Story>
<Story asChild name="streams live"><MakerPageScreen profile={streaming} read={ready} /></Story>
<Story asChild name="streams live Wada">
  <PageColours {look}><MakerPageScreen profile={{ ...streaming, look }} read={ready} /></PageColours>
</Story>
<Story asChild name="streams linked"><MakerPageScreen profile={{ ...member, channels: linked }} read={ready} /></Story>
<Story asChild name="streams own">
  <MakerPageScreen profile={{ ...mine, fanClips: undefined, channels: linked }} read={ready} />
</Story>
<Story asChild name="fan clips own Wada">
  <PageColours {look}><MakerPageScreen profile={{ ...mine, look }} read={ready} /></PageColours>
</Story>
<Story asChild name="fan clips friend">
  <MakerPageScreen profile={{ ...creator, relation: "friend", details: null }} following read={ready} />
</Story>
<Story asChild name="fan clips only"><MakerPageScreen profile={{ ...creator, sections: [] }} /></Story>
<Story asChild name="teen visitor">
  <MakerPageScreen profile={{ ...member, privacy: "friends", details: null, signedIn: false }} />
</Story>
