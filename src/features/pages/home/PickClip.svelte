<!-- The picked game's clip. Its poster is a plain picture, so the page is quick and nothing moves. The player comes once
     the page has loaded and half the clip is on screen, or by a press for someone who asked for less motion or less data. -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { bodyOnly, clipRate, createClipRate, pickSize } from "../../../lib/files/pick-size.ts";
  import { qualityInput } from "../../../lib/files/video-quality.ts";
  import { pickPublicWords } from "../../../lib/words/public/index.ts";
  import type { HomePick } from "./picks.ts";

  let { clip, shape, name }: { clip: HomePick["clip"]; shape?: number; name: string } = $props();
  const w = pickPublicWords(getWords().locale).home;
  let box: HTMLElement;
  let Player = $state.raw<typeof import("../../../lib/ui/ClipPlayer.svelte").default>();
  let file = $state("");
  let asks = $state(false);

  /** How fast this connection is. The poster has just come from the same place, so it answers before any clip has. */
  function speed() {
    const poster = createClipRate();
    for (const one of performance.getEntriesByName(new URL(clip.poster, location.href).href, "resource"))
      poster.record(bodyOnly(one as PerformanceResourceTiming));
    return clipRate.read() ?? poster.read();
  }

  async function start() {
    asks = false;
    try {
      const { default: loaded } = await import("../../../lib/ui/ClipPlayer.svelte");
      const size = pickSize({
        sizes: clip.files.map(one => one.size),
        boxShortPx: box.clientHeight,
        pixelRatio: devicePixelRatio,
        kbps: speed(),
        ...qualityInput(),
      });
      file = clip.files.find(one => one.size === size)!.url;
      Player = loaded;
    } catch {
      asks = true;
    }
  }

  function press() {
    // The button goes as the player comes, so the clip keeps the focus.
    box.focus({ preventScroll: true });
    void start();
  }

  $effect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || qualityInput().saveData) {
      asks = true;
      return;
    }
    const near = new IntersectionObserver(
      seen => {
        if (!seen.some(one => one.intersectionRatio >= 0.5)) return;
        near.disconnect();
        void start();
      },
      { threshold: 0.5 },
    );
    const watch = () => near.observe(box);
    if (document.readyState === "complete") watch();
    else addEventListener("load", watch, { once: true });
    return () => {
      removeEventListener("load", watch);
      near.disconnect();
    };
  });
</script>

<div
  class="clip"
  class:contained={clip.contained}
  style:aspect-ratio={clip.contained ? undefined : shape}
  bind:this={box}
  tabindex="-1"
  data-clip={Player ? "player" : asks ? "asks" : "poster"}
>
  <img src={clip.poster} alt={Player ? "" : w.clip(name)} elementtiming="pick" fetchpriority="high" />
  {#if Player}
    <div class="player">
      <Player
        framed
        fixedWide
        loop
        controls
        wide={file}
        poster={clip.poster}
        contained={clip.contained}
        label={w.clip(name)}
      />
    </div>
  {:else if asks}
    <span class="ask">
      <Button overClip variant="quiet" onclick={press}><Icon name="play" filled />{w.playClip}</Button>
    </span>
  {/if}
</div>

<style>
  .clip {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--menu-radius);
    background: var(--felt-deep);
  }
  .clip:focus {
    outline: none;
    box-shadow: none;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .contained img {
    object-fit: contain;
  }
  .player {
    position: absolute;
    inset: 0;
  }
  .player > :global(.clip) {
    height: 100%;
    aspect-ratio: auto;
  }
  .ask {
    position: absolute;
    bottom: var(--space-3);
    left: var(--space-3);
  }
</style>
