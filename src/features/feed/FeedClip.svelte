<!-- Instagram Reels. The choice belongs to this mount, not to the current viewport. -->
<script lang="ts">
  import { onMount } from "svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import type { FeedClip, ClipSource } from "./service.ts";
  import { pickSize, clipRate, nextSmallerSize } from "./pick-size.ts";
  import { sound } from "./sound.ts";
  let {
    item,
    active,
    ahead,
    next,
    playing,
    failure,
    now,
  }: {
    item: FeedClip;
    active: boolean;
    ahead: boolean;
    next: () => void;
    playing: () => void;
    failure: (bad: boolean) => void;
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
  let saveData = $state(false);
  const sizes = $derived(source?.files.map((file) => file.size) ?? []);
  onMount(() => {
    source = (matchMedia("(orientation: portrait)").matches ? item.upright : item.wide) ?? item.wide ?? item.upright!;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; downlink?: number } };
    saveData = connection?.saveData ?? false;
    size = pickSize({
      sizes,
      boxShortPx: Math.min(innerWidth, innerHeight),
      pixelRatio: devicePixelRatio,
      kbps: clipRate.read() ??
        (typeof connection?.downlink === "number" && connection.downlink > 0 ? connection.downlink * 1000 : null),
      saveData,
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
      {now}
      wide={source.files.find((file) => file.size === size)?.url}
      poster={source.poster}
      label={item.name}
      {active}
      loop
      sound={false}
      tapToPause={false}
      preload={active || (ahead && !saveData) ? "auto" : "none"}
      bind:muted={
        () => !active || $sound.muted,
        (muted) => {
          if (active) sound.keepSound(!muted);
        }
      }
      onstate={(state) => {
        if (active && state === "playing") playing();
        broken = state === "failed";
      }}
    >
      {#snippet failed()}
        {#if active}
          <div class="failure rk-glass-heavy" role="alert">
            <h2>{words.feed.clipFailed.title}</h2>
            <p>{words.feed.clipFailed.line}</p>
            <Button onclick={retry}>{words.common.tryAgain}</Button><Button variant="quiet" onclick={next}
              >{words.feed.next}</Button
            >
          </div>
        {/if}
      {/snippet}
    </ClipPlayer>
  {/key}
{/if}
<style>
  .failure { position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%); display: grid; text-align: center; gap: var(--space-2); padding: var(--space-4); width: min(var(--card-width-upright), 90%); border-radius: var(--radius-card); }
  p,
  h2 { margin: 0; }
  @media (orientation: portrait) and (max-height: 50rem) {
    .failure { top: 30%; padding: var(--space-3); gap: var(--space-1); }
    h2 { font-size: var(--text-lg); }
    p { font-size: var(--text-sm); }
  }
  @media (max-width: 37.5rem) {
    .failure { top: 33%; padding: var(--space-3); gap: var(--space-1); }
    h2 { font-size: var(--text-lg); }
    p { font-size: var(--text-sm); }
  }
  @media (max-height: 31.25rem) {
    /* Leave the maker and Play clear on the left of a sideways phone. */
    .failure { top: 46%; left: 68%; width: 50%; }
    p { display: none; }
  }
</style>
