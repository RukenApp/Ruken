<!-- A picked picture with Smaller and Bigger (components.md section 5): the round frame shows what will be kept. Drag
     the picture to move it. With keys or the pad, a press on the frame picks the picture up: the arrows and the D-pad
     move it, and a second press, Escape or Back puts it down. Until it is picked up, arrows move the ring on as
     anywhere else. The picture never leaves the frame. The page passes the picture and gets the size and place back. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import { getWords } from "./words.ts";
  import { pickPickingWords } from "../words/picking/index.ts";
  import { together } from "../words/together.ts";

  const words = getWords();
  const w = pickPickingWords(words.locale);

  let {
    src,
    wide = false,
    size = $bindable(1),
    x = $bindable(0),
    y = $bindable(0),
  }: { src: string; wide?: boolean; size?: number; x?: number; y?: number } = $props();

  const STEP = 0.25;
  const MOST = 3;
  /** How far one arrow moves the picture, as a share of the frame. */
  const NUDGE = 5;
  let from: { x: number; y: number; px: number; py: number } | undefined;
  let dragged = false;
  /** Picked up by a press, so the arrows move the picture. */
  let moving = $state(false);

  /** The picture covers the frame at every size: it can move half of what it has grown, each way. */
  const reach = $derived((size - 1) * 50);
  const keep = (at: number) => Math.min(reach, Math.max(-reach, at));
  $effect(() => {
    x = keep(x);
    y = keep(y);
  });

  function nudge(event: KeyboardEvent): void {
    if (!moving) return;
    if (event.key === "Escape") {
      moving = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (way === undefined) return;
    // Picked up, the picture holds the arrows even at its edge, so the ring stays on it until it is put down.
    x = keep(x + way[0]! * NUDGE);
    y = keep(y + way[1]! * NUDGE);
    event.preventDefault();
  }
</script>

<div class="crop" data-state={moving ? "moving" : size > 1 ? "bigger" : "rest"}>
  <button
    type="button"
    class="frame"
    class:wide
    aria-label={together(words.common.sentence(w.crop.label), w.crop.move)}
    aria-pressed={moving}
    data-pad-scope={moving ? "" : undefined}
    onkeydown={nudge}
    onblur={() => (moving = false)}
    onclick={() => {
      if (dragged) dragged = false;
      else moving = !moving;
    }}
    onpointerdown={event => {
      from = { x, y, px: event.clientX, py: event.clientY };
      dragged = false;
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onpointermove={event => {
      if (from === undefined) return;
      const across = event.currentTarget.clientWidth || 1;
      const nx = from.x + ((event.clientX - from.px) / across) * 100;
      const ny = from.y + ((event.clientY - from.py) / (event.currentTarget.clientHeight || 1)) * 100;
      if (Math.abs(nx - from.x) + Math.abs(ny - from.y) > 1) dragged = true;
      x = keep(nx);
      y = keep(ny);
    }}
    onpointerup={() => (from = undefined)}
    onpointercancel={() => (from = undefined)}
  >
    <img {src} alt="" draggable="false" style="transform: translate({x}%, {y}%) scale({size})" />
  </button>
  <div class="row">
    <Button variant="quiet" state={size <= 1 ? "disabled" : "rest"} onclick={() => (size = Math.max(1, size - STEP))}>
      {w.crop.smaller}
    </Button>
    <Button
      variant="quiet"
      state={size >= MOST ? "disabled" : "rest"}
      onclick={() => (size = Math.min(MOST, size + STEP))}
    >
      {w.crop.bigger}
    </Button>
  </div>
</div>

<style>
  .crop {
    display: grid;
    justify-items: center;
    gap: var(--space-4);
    width: 100%;
  }
  .frame[aria-pressed="true"] {
    box-shadow: 0 0 0 var(--ring-width) var(--pay-light);
    cursor: move;
  }
  .frame {
    width: var(--crop-size);
    aspect-ratio: 1;
    padding: 0;
    border: 0;
    overflow: hidden;
    border-radius: var(--radius-round);
    corner-shape: var(--corner-round);
    background: var(--felt-deep);
    box-shadow: 0 0 0 var(--ring-width) var(--chalk);
    touch-action: none;
    cursor: grab;
  }
  .frame.wide {
    width: 100%;
    aspect-ratio: 3;
    border-radius: var(--radius-box);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transform-origin: center;
    user-select: none;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-3);
  }
</style>
