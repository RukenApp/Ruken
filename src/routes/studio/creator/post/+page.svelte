<script lang="ts">
  import { resolve } from "$app/paths";
  import { PostSteps } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../../lib/words/creators/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { post: w, home } = pickCreatorsWords(getWords().locale);
</script>

<svelte:head><title>{w.title}</title></svelte:head>
{#if data.blocked}
  <section class="studio rk-solid" data-posting={data.blocked} data-state="blocked">
    <h1>{w.title}</h1>
    <p>{data.blocked === "game" ? w.game.no : w[data.blocked]}</p>
    <a href={resolve("/studio/creator")}>{home.back}</a>
  </section>
{:else if data.start}
  {#key data.start}<PostSteps start={data.start} />{/key}
{/if}
