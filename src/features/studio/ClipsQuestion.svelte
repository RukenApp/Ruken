<!-- Instagram Reels clip shapes, studio.html#q-clips -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import UploadSlot from "./UploadSlot.svelte";

  let { slug, busy = $bindable(false) }: { slug: string; busy?: boolean } = $props();
  const { studio: w, media } = pickMakerWords(getWords().locale);
  const shapes = ["upright", "wide", "pictures"] as const;
  const uploading = $state({ upright: false, wide: false, pictures: false });
  $effect(() => {
    busy = shapes.some(shape => uploading[shape]);
  });
</script>

<p>{w.play}</p>
{#each shapes as shape (shape)}
  <UploadSlot {slug} {shape} bind:busy={uploading[shape]} />
{/each}
<p>{media.rules}</p>
