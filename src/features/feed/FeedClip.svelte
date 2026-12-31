<!-- Instagram Reels. The choice belongs to this mount, not to the current viewport. -->
<script lang="ts">
  import { onMount } from "svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import type { FeedClip, ClipSource } from "./service.ts";
  import { pickSize, clipRate, nextSmallerSize } from "../../lib/files/pick-size.ts";
  import { qualityInput } from "../../lib/files/video-quality.ts";
  import type { Held } from "../../lib/ui/held-clips.ts";
  import { sound } from "./sound.ts";
  let {
    item,
    active,
    ahead,
    next,
    onclip,
    playing,
    failure,
    held,
    onshown = () => {},
    now,
  }: {
    item: FeedClip;
    active: boolean;
    ahead: boolean;
    next: () => void;
    playing: () => void;
    onclip?: (event: MouseEvent) => void;
    failure: (bad: boolean) => void;
    /** The frame it was left on, until `onshown` says that the clip itself shows. */
    held?: Held;
    onshown?: () => void;
    now?: "failed";
  } = $props();
  const words = getWords();
  let source = $state<ClipSource>(),
    size = $state(0),
    attempt = $state(0);
  let broken = $state(false);
  $effect(() => {
    if (active) failure(broken);
  });
  let video = $state<HTMLVideoElement>();
  // Someone who comes back finds the frame they left on, and the clip goes on from there.
  $effect(() => {
    if (!active || !video || !held || !source) return;
    if (held.poster !== source.poster) return onshown();
    const clip = video,
      { at, picture } = held;
    clip.after(picture);
    const goOn = () => (clip.currentTime = at);
    if (clip.readyState) goOn();
    else clip.addEventListener("loadedmetadata", goOn, { once: true });
    return () => {
      clip.removeEventListener("loadedmetadata", goOn);
      picture.remove();
      onshown();
    };
  });
  let saveData = $state(false);
  const sizes = $derived(source?.files.map(file => file.size) ?? []);
  onMount(() => {
    source = (matchMedia("(orientation: portrait)").matches ? item.upright : item.wide) ?? item.wide ?? item.upright!;
    const { connection } = navigator as Navigator & { connection?: { downlink?: number } };
    const quality = qualityInput();
    saveData = quality.saveData;
    size = pickSize({
      sizes,
      boxShortPx: Math.min(innerWidth, innerHeight),
      pixelRatio: devicePixelRatio,
      kbps:
        clipRate.read() ??
        (typeof connection?.downlink === "number" && connection.downlink > 0 ? connection.downlink * 1000 : null),
      ...quality,
    });
  });
  function retry() {
    size = nextSmallerSize(sizes, size);
    attempt++;
    broken = false;
  }
</script>

{#if source}
  {#key attempt}
    <ClipPlayer
      {onclip}
      {now}
      wide={source.files.find(file => file.size === size)?.url}
      poster={source.poster}
      contained={source.contained}
      label={item.name}
      {active}
      loop
      sound={false}
      tapToPause={false}
      preload={active || (ahead && !saveData) ? "auto" : "none"}
      bind:muted={
        () => !active || $sound.muted,
        muted => {
          if (active) sound.keepSound(!muted);
        }
      }
      bind:video
      onstate={state => {
        // A clip says it plays a moment before its first frame is there.
        if (state === "playing" && video?.requestVideoFrameCallback) video.requestVideoFrameCallback(onshown);
        else if (state === "playing" || state === "failed" || state === "paused" || state === "ended") onshown();
        if (active && state === "playing") playing();
        broken = state === "failed";
      }}
    >
      {#snippet failed()}
        {#if active}
          <div class="failure" role="alert">
            <h2>{words.feed.clipFailed.title}</h2>
            <p>{words.feed.clipFailed.line}</p>
            <Button wide onclick={retry}><Icon name="restart" size="small" />{words.common.tryAgain}</Button>
            <Button wide variant="quiet" onclick={next}>{words.feed.next}</Button>
          </div>
        {/if}
      {/snippet}
    </ClipPlayer>
  {/key}
{:else}
  <!-- The server can't tell which way the screen is held, so the page itself picks the picture, and it shows before any script comes. -->
  {@const tall = item.upright ?? item.wide}
  {@const wide = item.wide ?? item.upright}
  <picture class:tall={tall?.contained} class:wide={wide?.contained}>
    <source media="(orientation: portrait)" srcset={tall?.poster} /><img
      loading={active ? "eager" : "lazy"}
      fetchpriority={active ? "high" : undefined}
      alt=""
      src={wide?.poster}
    />
  </picture>
{/if}

<style>
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  @media (orientation: portrait) {
    .tall img {
      object-fit: contain;
    }
  }
  @media (orientation: landscape) {
    .wide img {
      object-fit: contain;
    }
  }
  /* Center within the space above the maker, title and Play. Keep the card above the clip shade. */
  .failure {
    position: absolute;
    z-index: 1;
    inset: calc(var(--feed-top) + var(--top-row-height)) 0 calc(var(--feed-bottom) + 3 * var(--target-big));
    margin: auto;
    width: min(var(--feed-fail-width), calc(100% - var(--space-7)));
    height: fit-content;
    display: grid;
    align-items: stretch;
    text-align: left;
    gap: var(--space-3);
    padding: var(--space-6);
    background: var(--felt);
    border-radius: var(--radius-card);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-md)/1.1 var(--font-display);
  }
  p {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-md)/var(--line-text) var(--font-text);
  }
  @media (max-width: 37.5rem), (max-height: 45rem) {
    .failure {
      top: calc(var(--feed-top) + var(--window-top) + var(--menu-item));
      bottom: calc(var(--feed-bottom) + 3 * var(--target));
      padding: var(--space-4) var(--space-5);
      gap: var(--space-2);
    }
    h2 {
      font-size: var(--text-xl);
    }
    p {
      font-size: var(--text-sm);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .failure {
      margin-block: 0;
    }
  }
  @media (max-height: 38rem) {
    .failure {
      padding: var(--space-2) var(--space-5);
      gap: var(--space-1);
    }
    h2 {
      font-size: var(--title-sm);
    }
    p {
      font: var(--weight-text) var(--text-xs)/var(--line-tight) var(--font-text);
    }
    .failure :global(.button) {
      min-height: var(--target-small);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .failure {
      --caption-end: min(
        50%,
        calc(var(--feed-side) + var(--feed-edge) + var(--space-2)),
        calc(100% - var(--feed-side) - var(--feed-edge) + var(--space-2))
      );
      inset: calc(var(--feed-top) + var(--window-top) + var(--menu-item)) var(--feed-edge) auto
        max(var(--caption-end), calc(50% + var(--space-5) - var(--feed-fail-width) / 2));
      margin-inline: 0;
      width: auto;
      max-width: var(--feed-fail-width);
      padding: var(--space-3) var(--space-5);
      gap: var(--space-2);
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) and (height < 22rem) {
    p {
      display: none;
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .failure {
      top: calc(var(--feed-top) + var(--top-row-height));
      bottom: calc(var(--feed-bottom) + 3 * var(--target-big));
    }
  }
</style>
