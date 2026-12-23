<!-- A picture someone put up, blurred until it is tapped (staff.html #holdp). Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";

  let { src, title, clear = false }: { src: string; title: string; /** For the catalogue: starts with the blur off. */ clear?: boolean } = $props();
  const { held: w, shell } = pickStaffWords(getWords().locale);
  let blurred = $state(untrack(() => !clear)), broken = $state(false);
  /** A picture that failed before the page came alive sends no error to hear. */
  const loaded = (image: HTMLImageElement) => { broken = image.complete && !image.naturalWidth; };
</script>

<button type="button" class="look" data-blur={broken ? undefined : blurred ? "on" : "off"}
  onclick={() => { if (broken) broken = false; else blurred = !blurred; }}>
  <span class="shot">
    {#if broken}{shell.loadFailed}
    {:else}<img {src} alt={blurred ? w.blurred : title} loading="lazy" onerror={() => broken = true} {@attach loaded} />{/if}
  </span>
  <span class="tap">{broken ? shell.retry : blurred ? w.clear : w.blur}</span>
</button>

<style>
  .look { display: grid; padding: 0; border: 0; border-radius: var(--radius-field); background: none; color: var(--chalk); font: inherit; cursor: pointer; }
  .shot { display: grid; place-items: center; aspect-ratio: 16 / 9; overflow: hidden; border-radius: var(--radius-field); background: var(--felt); }
  /* All of it, never cropped: what is cut off could be the reason to keep it out. */
  img { width: 100%; height: 100%; object-fit: contain; }
  [data-blur="on"] img { filter: var(--play-blur); transform: scale(var(--clip-blur-scale)); }
  .tap { display: grid; place-items: center; min-height: var(--target-small); color: var(--pay-light); font-weight: var(--weight-strong); text-decoration: underline; }
</style>
