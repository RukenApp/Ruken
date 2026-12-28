<script lang="ts">
  import { pickProfileWords } from "../../../lib/words/profiles/index.ts";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();
</script>

<svelte:head><title>{pickProfileWords(data.languages).pageEditor.title}</title></svelte:head>
<!-- They can go to another studio in another tab. What is on this page is then read again, so nothing typed for one is saved to the other. -->
{#key data.as}{@render children()}{/key}
