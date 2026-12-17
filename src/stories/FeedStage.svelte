<!-- Full-screen Reels examples with the real overlay and a local clip. -->
<script lang="ts">
  import { FeedClip, FeedEnd, FeedOverlay, SoundCue } from "../features/feed/feed.browser.ts";
  import TopRow from "../lib/ui/TopRow.svelte";
  import Tabs from "../lib/ui/Tabs.svelte";
  import IconButton from "../lib/ui/IconButton.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  import ShareCard from "../lib/ui/ShareCard.svelte";
  import SignInAskCard from "../lib/ui/SignInAskCard.svelte";
  import Stage from "./Stage.svelte";
  import wide from "./clips/wide.mp4";
  import tall from "./clips/tall.mp4";

  let { tab = "fresh", end = false, failed = false, cue = false, card }: {
    tab?: "fresh" | "followed" | "your-turn";
    end?: boolean;
    failed?: boolean;
    cue?: boolean;
    card?: "share" | "ways" | "qr" | "ask";
  } = $props();
  const empty = $derived(end || tab !== "fresh");
  const tabs = [
    { value: "fresh", label: "Fresh" },
    { value: "followed", label: "Followed" },
    { value: "your-turn", label: "Your turn" },
  ];
  const source = (url: string) => ({ poster: "", files: [{ size: 360, url }] });
  const item = {
    id: "orbit", key: "orbit", slug: "orbit", name: "Orbit", oneLine: "Hop from moon to moon.",
    wide: source(wide), upright: source(tall),
    maker: { name: "Pixel", handle: "pixel", listed: true, mine: false, following: false, photo: null },
    marks: { likes: 1200, saves: 318, reposts: 96, liked: false, saved: false, reposted: false },
    friends: { faces: [], more: 0 },
  };
  const noop = () => {};
</script>

{#snippet volume()}
  <SoundCue {cue}><IconButton icon="muted" overClip label="Turn sound on" /></SoundCue>
{/snippet}
<Stage clip={!empty}>
  <div class="screen" inert={!!card} class:empty data-pad="line">
    <TopRow overClip>
      {#snippet left()}{#if !empty}{@render volume()}{/if}{/snippet}
      {#snippet center()}<Tabs {tabs} value={tab} label="Feed" overClip />{/snippet}
      {#snippet buttons()}<IconButton icon="search" label="Search" overClip />{/snippet}
    </TopRow>
    {#if empty}
      <FeedEnd {tab} />
    {:else}
      <div class="video">
        <FeedClip {item} active ahead={false} next={noop} failure={noop} playing={noop} now={failed ? "failed" : undefined} />
      </div>
      <FeedOverlay {item} {failed} {volume} press={noop} move={noop} />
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
  .screen, .video { position: absolute; inset: 0; }
  .screen { display: grid; place-items: center; }
  .screen :global(button.round) { width: var(--feed-round); height: var(--feed-round); }
  .empty { background: var(--felt); padding: var(--target-big) var(--space-3) var(--feed-bottom); }
  .empty :global(.rk-glass) { background: var(--felt-raised); box-shadow: none; text-shadow: none; }
  .video::after { content: ""; position: absolute; inset: 0; background: var(--feed-shade); pointer-events: none; }
  @media (orientation: landscape) { .empty { padding-bottom: var(--space-2); } }
</style>
