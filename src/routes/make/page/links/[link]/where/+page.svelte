<script lang="ts">
  import { pickProfileWords } from "../../../../../../lib/words/profiles/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickProfileWords(data.languages).pageEditor.where}</title></svelte:head>
