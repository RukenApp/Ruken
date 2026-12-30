<!-- Xbox Game Pass edge menu. Placement lasts for this visit without writing device storage. -->
<script module lang="ts">
  let remembered: TabPlace | undefined;
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import Wordmark from "../../lib/ui/Wordmark.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import {
    FIRST_PLACE,
    TAB_WIDTH,
    dragSpot,
    heightRange,
    isDrag,
    tabByKey,
    tabRest,
    type TabPlace,
  } from "./menu-tab.ts";

  let {
    onopen,
    initial,
    dragging = false,
  }: {
    onopen: (place: TabPlace) => void;
    initial?: TabPlace;
    dragging?: boolean;
  } = $props();
  const w = getWords().playCard;
  let place = $state<TabPlace>(FIRST_PLACE);
  let probe: HTMLDivElement;
  let press: { id: number; x: number; y: number; left: number; top: number } | undefined;
  let spot = $state<{ left: number; top: number }>();
  let dragged = false;

  /** The player's own height: a try has a bar under it. */
  const room = () => probe.offsetParent?.clientHeight || innerHeight;
  function bounds() {
    const style = getComputedStyle(probe);
    return {
      windowWidth: innerWidth,
      windowHeight: room(),
      insets: { top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom) },
    };
  }
  function fit() {
    const { insets } = bounds();
    const { least, most } = heightRange(room(), insets);
    place = { ...place, height: Math.max(least, Math.min(most, place.height)) };
  }
  onMount(() => {
    place = initial ?? remembered ?? FIRST_PLACE;
    fit();
  });
  function remember(next: TabPlace) {
    place = next;
    if (!initial) remembered = next;
  }
  function down(event: PointerEvent) {
    if (press || event.button !== 0) return;
    const button = event.currentTarget as HTMLElement;
    const { left, top } = button.getBoundingClientRect();
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, left, top };
    dragged = false;
    button.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent) {
    if (press?.id !== event.pointerId) return;
    const dx = event.clientX - press.x,
      dy = event.clientY - press.y;
    if (!spot && !isDrag(dx, dy)) return;
    dragged = true;
    spot = dragSpot({ left: press.left + dx, top: press.top + dy, ...bounds() });
  }
  function release(event: PointerEvent) {
    if (press?.id !== event.pointerId) return;
    if (event.type === "pointerup") {
      move(event);
      if (spot) remember(tabRest({ centreX: spot.left + TAB_WIDTH / 2, top: spot.top, ...bounds() }));
    }
    spot = press = undefined;
  }
  function key(event: KeyboardEvent) {
    const next = tabByKey(place, event.key, heightRange(room(), bounds().insets));
    if (!next) return;
    event.preventDefault();
    remember(next);
  }
  export function position() {
    return place;
  }
</script>

<svelte:window onresize={fit} />
<div
  class="edge"
  bind:this={probe}
  class:right={place.side === "right"}
  data-state={spot || dragging ? "dragging" : "rest"}
  style:top={spot ? spot.top + "px" : place.height * 100 + "%"}
  style:left={spot ? spot.left + "px" : dragging ? "var(--space-4)" : place.side === "left" ? "0" : undefined}
>
  {#if spot || dragging}
    <span class="track" class:nearRight={spot && spot.left + TAB_WIDTH / 2 > innerWidth / 2}></span>
  {/if}
  <Button
    variant="plain"
    data-pad-first=""
    data-edge={place.side}
    data-dragging={spot || dragging ? "yes" : "no"}
    aria-label={w.menu}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={release}
    onpointercancel={release}
    onlostpointercapture={release}
    onkeydown={key}
    onclick={event => {
      if (!dragged || !event.detail) onopen(place);
    }}
  >
    <Wordmark short />
  </Button>
</div>

<style>
  .edge {
    position: absolute;
    padding-block: var(--window-top) env(safe-area-inset-bottom);
    pointer-events: none;
  }
  .edge.right {
    right: 0;
  }
  .track {
    position: fixed;
    left: 0;
    width: var(--edge-rail);
    height: var(--edge-track);
    transform: translateY(calc(var(--target) / 2 - 50%));
    background: var(--edge-ink);
    border-radius: var(--edge-left);
  }
  .track.nearRight {
    left: auto;
    right: 0;
    border-radius: var(--edge-right);
  }
  .edge :global(.wordmark.short) {
    font-size: var(--text-xl);
  }
  .edge :global(button.button) {
    position: absolute;
    top: 0;
    padding: 0;
    width: var(--target-small);
    height: var(--target);
    pointer-events: auto;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    border-radius: var(--edge-left);
    outline-offset: calc(-2 * var(--ring-width));
  }
  .edge.right[data-state="rest"] :global(button.button) {
    right: 0;
    border-radius: var(--edge-right);
  }
  .edge[data-state="dragging"] :global(button.button) {
    border-radius: var(--radius-tile);
  }
</style>
