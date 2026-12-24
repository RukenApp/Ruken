<!-- Linktree. The local stand-in for the place's own sign-in. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../../../../../lib/ui/Button.svelte";
  import { getWords } from "../../../../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../../../../lib/words/creators/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { places, channel: { preview } } = pickCreatorsWords(getWords().locale);
</script>

<form class="rk-solid" method="get" action={resolve("/studio/creator/streams/back/[place=place]", { place: data.place })} data-sveltekit-reload>
  <h1>{preview.title(places[data.place])}</h1>
  <p>{preview.line}</p>
  <input type="hidden" name="state" value={data.state} />
  {#each data.choices as choice (choice.name)}
    <Button type="submit" name="code" value={choice.code} variant="quiet">{choice.name}</Button>
  {/each}
  <Button type="submit" name="code" value="no" variant="plain">{preview.no}</Button>
  <Button type="submit" name="code" value="down" variant="plain">{preview.down}</Button>
</form>

<style>
  form { display: grid; max-width: var(--card-width-sideways); margin: auto; padding: var(--space-5); gap: var(--space-3); }
  h1, p { margin: 0; }
</style>
