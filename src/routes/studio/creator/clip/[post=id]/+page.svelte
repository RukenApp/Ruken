<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { ClipPage } from "../../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../../../lib/words/creators/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { clip: w } = pickCreatorsWords(getWords().locale);
  /** Its page is gone, so Back doesn't come here again. */
  const leave = (deleted: boolean) =>
    goto(resolve("/studio/creator"), { replace: true, state: deleted ? { clipDeleted: true } : {} });
</script>

<svelte:head><title>{w.of(data.clip.game.name)}</title></svelte:head>
{#key data.clip.id}<ClipPage clip={data.clip} asOf={data.asOf} origin={page.url.origin} onleave={leave} />{/key}
