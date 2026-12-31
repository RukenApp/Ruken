<script lang="ts">
  import { pickProfileWords } from "../../../lib/words/profiles/index.ts";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();
  const w = $derived(pickProfileWords(data.languages).pageEditor);
</script>

<svelte:head><title>{data.profile.studio ? w.studio.title : w.title}</title></svelte:head>
<!-- They can go to another studio in another tab. What is on this page is then read again, so nothing typed for one is saved to the other. -->
{#key data.as}{@render children()}{/key}
