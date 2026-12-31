<!-- Instagram Reels. Native snap handles touch, wheel and trackpad scrolling. -->
<script lang="ts">
  import { onMount, untrack, type Snippet } from "svelte";
  import type { ListedItem } from "./item-list.ts";
  import type { FeedClip as Item } from "./service.ts";
  import FeedClip from "./FeedClip.svelte";
  import { clipRate } from "../../lib/files/pick-size.ts";
  import type { Held } from "../../lib/ui/held-clips.ts";
  import { moves } from "../../lib/ui/moves.ts";
  import { sound } from "./sound.ts";
  let {
    items,
    index = $bindable(),
    covered,
    still = false,
    onclip,
    onpull,
    playing,
    held = $bindable(),
    failed = $bindable(),
    controls,
    children,
  }: {
    items: ListedItem<Item>[];
    index: number;
    covered: boolean;
    /** The page is a sheet over the feed, so its pictures are enough and no clip is fetched. */
    still?: boolean;
    onclip: () => void;
    /** Asks for the feed again: a finger pulled the first clip down. */
    onpull?: () => void;
    playing: (id: string) => void;
    /** The frame the current clip was left on. */
    held?: Held;
    failed: boolean;
    controls?: Snippet;
    children: Snippet;
  } = $props();
  let pager: HTMLElement;
  let moving = $state(false),
    played = $state("");
  let frame = 0;
  // Where a key, the gamepad or a step button is sliding to. Focus given to a pinned control can stop the slide between two
  // clips, so once the pager is still it slides on from there. A finger or a wheel takes over.
  let target: number | undefined;
  let tries = 0;
  function settle() {
    cancelAnimationFrame(frame);
    const top = pager.scrollTop;
    // The first animation callback may run in the scroll event's own frame.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (top !== pager.scrollTop) return;
        if (target !== undefined && tries && Math.abs(target * pager.clientHeight - top) > 1) {
          tries--;
          pager.scrollTo({ top: target * pager.clientHeight, behavior: "smooth" });
          return settle();
        }
        moving = false;
        target = undefined;
      });
    });
  }
  function resume() {
    if (target === undefined) return;
    tries = 3;
    settle();
  }
  function takeOver(event: Event) {
    target = undefined;
    if (onpull && index === 0 && "touches" in event) from = (event as TouchEvent).touches[0];
  }
  /** Where a finger came down on the first clip. The browser keeps its own pull for the page, and here the pager is what scrolls. */
  let from = $state.raw<Touch>();
  // Keep the snapped end panel at the first new clip. Leave an in-progress swipe alone.
  let previous = untrack(() => items.length);
  $effect(() => {
    const count = items.length;
    const at = untrack(() => index);
    if (count === 0 || count < previous || at === previous) pager.scrollTop = at * pager.clientHeight;
    previous = count;
  });
  let height = 0;
  function resize() {
    if (covered || !pager.clientHeight) return false;
    if (!height) {
      height = pager.clientHeight;
      return false;
    }
    if (pager.clientHeight === height) return false;
    height = pager.clientHeight;
    pager.scrollTop = index * height;
    return true;
  }
  function scroll() {
    // WebKit can scroll before the resize observer runs.
    if (!pager.clientHeight || resize()) return;
    moving = moves();
    cancelAnimationFrame(frame);
    const at = Math.min(items.length, Math.max(0, Math.round(pager.scrollTop / pager.clientHeight)));
    if (index !== at) {
      sound.leave();
      index = at;
      failed = false;
    }
    if (moving) settle();
  }
  export function restore(at: number) {
    target = undefined;
    height = pager.clientHeight;
    pager.scrollTop = at * height;
  }
  export function move(by: number) {
    const at = Math.min(items.length, Math.max(0, index + by));
    if (at === index) return;
    moving = moves();
    height = pager.clientHeight;
    target = moving ? at : undefined;
    tries = 0;
    pager.scrollTo({
      top: at * height,
      behavior: moving ? "smooth" : "instant",
    });
  }
  // A covered pager has zero height, including when Kit restores its snapshot. On the first run, a pager already moved is
  // one swiped before this script arrived: keep its place.
  let early = true;
  $effect(() => {
    if (covered) {
      height = 0;
      return;
    }
    untrack(() => (early && pager.scrollTop ? scroll() : restore(index)));
    early = false;
  });
  onMount(() => {
    if (!covered) height = pager.clientHeight;
    const sizes = new ResizeObserver(resize);
    sizes.observe(pager);
    pager.addEventListener("touchstart", takeOver, { passive: true });
    pager.addEventListener("wheel", takeOver, { passive: true });
    const record = (entries: PerformanceEntry[]) => {
      for (const entry of entries)
        if (entry.name.startsWith(location.origin + "/media/") && entry.name.endsWith(".mp4"))
          clipRate.record(entry as PerformanceResourceTiming);
    };
    record(performance.getEntriesByType("resource"));
    const observer = new PerformanceObserver(list => record(list.getEntries()));
    observer.observe({ entryTypes: ["resource"] });
    return () => {
      sizes.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });
</script>

<div
  class="pager"
  inert={covered}
  tabindex="-1"
  data-moving={covered ? undefined : moving ? "yes" : "no"}
  data-pad={covered ? undefined : "line"}
  bind:this={pager}
  onscroll={scroll}
  onfocusin={resume}
>
  {#if from && onpull}
    {#await import("./PullDown.svelte") then pull}
      <pull.default pager={() => pager} {from} {onpull} onend={() => (from = undefined)} />
    {/await}
  {/if}
  {#each items as item, i (item.entryKey)}
    <section
      data-id={item.id}
      data-entry={item.entryKey}
      data-slug={item.slug}
      data-current={!covered && i === index}
      inert={i !== index}
    >
      {#if Math.abs(i - index) <= 1}
        <FeedClip
          {onclip}
          {item}
          active={!covered && !still && i === index}
          ahead={i === index + 1 && played === items[index]?.entryKey}
          next={() => move(1)}
          failure={bad => (failed = bad)}
          held={i === index ? held : undefined}
          onshown={() => (held = undefined)}
          playing={() => {
            played = item.entryKey;
            playing(item.id);
          }}
        />
      {:else}
        <picture>
          <source media="(orientation: portrait)" srcset={item.upright?.poster ?? item.wide?.poster} /><img
            loading="lazy"
            alt=""
            src={item.wide?.poster ?? item.upright?.poster}
          />
        </picture>
      {/if}
    </section>
  {/each}
  {#key items.length}
    <section class="last" inert={index !== items.length}>
      {#if index === items.length}{@render children()}{/if}
    </section>
  {/key}
  <!-- The browser scrolls the pager only for a touch that starts inside it, so the controls stay in it, pinned over the clips. -->
  {#if controls}<div class="controls"><div>{@render controls()}</div></div>{/if}
</div>

<style>
  .pager {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    scroll-snap-type: y mandatory;
    overscroll-behavior: contain;
    scrollbar-width: none;
    container-type: size;
  }
  .controls {
    position: sticky;
    bottom: 0;
    height: 0;
  }
  .controls > div {
    position: absolute;
    inset: auto 0 0;
    height: 100cqh;
    pointer-events: none;
  }
  section,
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    scroll-snap-align: start;
    scroll-snap-stop: always;
  }
  section {
    position: relative;
  }
  section:not(.last)::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--feed-shade);
    pointer-events: none;
  }
  .last {
    display: grid;
    place-items: center;
    padding: var(--feed-bottom) var(--space-3);
  }
  @media (max-height: 31.25rem) and (orientation: landscape), (min-width: 68.75rem) and (min-height: 37.5rem) {
    .last {
      padding-block: var(--target-big) var(--space-2);
    }
  }
  .last:has(> :global([data-state="end"])) {
    align-content: start;
    padding-top: var(--feed-empty-top);
  }
</style>
