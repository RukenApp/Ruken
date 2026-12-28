<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { TeamPage } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../../lib/words/studios/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const w = pickStudiosWords(getWords().locale);
</script>

<svelte:head><title>{w.team.title(data.team.name)}</title></svelte:head>
<TeamPage team={data.team} reload={() => invalidate("studio:team")} />
