<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { LanguageLines } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.language.code}
  <LanguageLines {...data} refresh={invalidateAll} visit={path => void goto(resolve(path as "/make"))} />
{/key}
