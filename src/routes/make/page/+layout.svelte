<script lang="ts">
  import { pickProfileWords } from "../../../lib/words/profiles/index.ts";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();
</script>

<svelte:head><title>{pickProfileWords(data.languages).pageEditor.title}</title></svelte:head>
{@render children()}
