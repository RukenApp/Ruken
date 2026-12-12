<!-- A QR code with the face in the middle (components.md section 6). The encoder comes with the first slice that shows
     a real code (slice 5's ShareCard, spec "Not built here"); until then the frame draws a fixed stand-in pattern. -->
<script lang="ts">
  import Face from "./Face.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let { name, face, size = "normal" }: { name: string; face?: string; size?: "small" | "normal" } = $props();

  // A fixed 21 by 21 stand-in: the three finder squares and a scatter, so the frame and the face can be judged.
  const cells = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    const finder = (fx: number, fy: number) => {
      const dx = x - fx;
      const dy = y - fy;
      if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null;
      return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
    };
    const f = finder(0, 0) ?? finder(14, 0) ?? finder(0, 14);
    return f ?? (x * 7 + y * 13 + x * y) % 3 === 0;
  });
</script>

<figure class="qr {size}" role="img" aria-label={words.qr.label(name)} data-state="standIn">
  <svg viewBox="0 0 21 21" aria-hidden="true" shape-rendering="crispEdges">
    {#each cells as on, i (i)}{#if on}<rect x={i % 21} y={Math.floor(i / 21)} width="1" height="1" />{/if}{/each}
  </svg>
  <span class="face"><Face src={face} {name} size="small" /></span>
</figure>

<style>
  .qr { position: relative; display: grid; place-items: center; width: calc(var(--crop-size) * 0.9); aspect-ratio: 1; margin: 0; padding: var(--space-4); border-radius: var(--radius-tile); background: var(--chalk); }
  .small { width: calc(var(--crop-size) * 0.6); padding: var(--space-3); }
  svg { width: 100%; height: 100%; fill: var(--felt-deep); }
  .face { position: absolute; display: grid; padding: var(--space-1); border-radius: var(--radius-field); background: var(--chalk); }
</style>
