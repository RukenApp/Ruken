<!-- Full-screen Reels examples with the real overlay and a local clip. -->
<script lang="ts">
  import { creatorPosts, FeedClip, FeedEnd, FeedOverlay, SoundCue } from "../features/feed/feed.browser.ts";
  import TopRow from "../lib/ui/TopRow.svelte";
  import Tabs from "../lib/ui/Tabs.svelte";
  import IconButton from "../lib/ui/IconButton.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  import ShareCard from "../lib/ui/ShareCard.svelte";
  import SignInAskCard from "../lib/ui/SignInAskCard.svelte";
  import Stage from "./Stage.svelte";
  import wide from "./clips/wide.mp4";
  import tall from "./clips/ladder/tall/240.mp4";

  let {
    tab = "fresh",
    end = false,
    failed = false,
    cue = false,
    card,
    name = "Orbit",
    playing,
    playtestBadge,
    fan,
    stream,
  }: {
    stream?: "twitch" | "kick" | "ended" | "external";
    fan?: string;
    tab?: "fresh" | "followed" | "your-turn";
    end?: boolean;
    failed?: boolean;
    cue?: boolean;
    card?: "share" | "ways" | "qr" | "ask";
    name?: string;
    /** How many are playing it now. */
    playing?: number;
    playtestBadge?: boolean;
  } = $props();
  const empty = $derived(end || tab !== "fresh");
  const tabs = [
    { value: "fresh", label: "Fresh" },
    { value: "followed", label: "Followed" },
    { value: "your-turn", label: "Your turn" },
  ];
  const source = (url: string) => ({ poster: "", files: [{ size: 360, url }] });
  const place = $derived(stream === "kick" ? ("kick" as const) : ("twitch" as const));
  const item = $derived({
    post: fan
      ? {
          id: "sample",
          kind: stream ? ("stream" as const) : ("clip" as const),
          says: stream === "ended" ? null : "Made it without a single hit!",
          stream: stream
            ? {
                place,
                channel: "rosa",
                live: stream !== "ended",
                watching: stream === "ended" ? null : 1234,
                endedAt: stream === "ended" ? "2026-12-22T01:00:00Z" : null,
                endedAgoMs: stream === "ended" ? 7_200_000 : undefined,
                pages: {
                  channel: "/studio/creator/streams/fake/channel?name=rosa&place=" + place,
                  frame: stream === "twitch" ? "/studio/creator/streams/fake/player?name=rosa&place=twitch" : null,
                },
              }
            : null,
          creator: { name: fan, handle: "rosa", photo: null, following: false, mine: false },
          by: { name: "Pixel", handle: "pixel" },
        }
      : undefined,
    id: "orbit",
    key: "orbit",
    slug: "orbit",
    name,
    playing,
    playtestBadge,
    oneLine: "Hop from moon to moon.",
    wide: source(wide),
    upright: source(tall),
    maker: { name: "Pixel", handle: "pixel", listed: true, mine: false, following: false, photo: null },
    marks: { likes: 1200, saves: 318, reposts: 96, liked: false, saved: false, reposted: false },
    friends: { faces: [], more: 0 },
  });
  const noop = () => {};
</script>

{#snippet volume()}
  <SoundCue {cue}><IconButton icon="muted" overClip label="Turn sound on" /></SoundCue>
{/snippet}
<Stage clip={!empty}>
  <div class="screen" inert={!!card} class:empty data-plain={empty ? "" : undefined} data-pad="line">
    <TopRow overClip left={empty ? undefined : volume}>
      {#snippet center()}<Tabs {tabs} value={tab} label="Feed" overClip />{/snippet}
      {#snippet buttons()}<IconButton icon="search" label="Search" overClip data-in-menu="" />{/snippet}
    </TopRow>
    {#if empty}
      <FeedEnd {tab} />
    {:else}
      <div class="video">
        <FeedClip
          {item}
          active
          ahead={false}
          next={noop}
          failure={noop}
          playing={noop}
          now={failed ? "failed" : undefined}
        />
      </div>
      {#if fan}
        {#await creatorPosts() then posts}
          <FeedOverlay {item} {failed} {volume} press={noop} move={noop} info={posts.Info} />
        {/await}
      {:else}
        <FeedOverlay {item} {failed} {volume} press={noop} move={noop} />
      {/if}
    {/if}
    <MenuBar current="feed" overClip />
  </div>
  {#if card === "ask"}
    <SignInAskCard feed open />
  {:else if card}
    <ShareCard open name={item.name} link="https://example.org/g/orbit" signedIn={false} view={card} />
  {/if}
</Stage>

<style>
  .screen,
  .video {
    position: absolute;
    inset: 0;
  }
  .screen {
    display: grid;
    place-items: center;
  }
  .screen :global(button.round) {
    width: var(--feed-round);
    height: var(--feed-round);
  }
  .empty {
    background: var(--felt);
    align-content: start;
    padding: var(--feed-empty-top) var(--space-3) var(--feed-bottom);
  }
  .video::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--feed-shade);
    pointer-events: none;
  }
  @media (orientation: portrait) and (max-width: 37.5rem) {
    .video {
      --clip-middle: 35%;
    }
  }
</style>
