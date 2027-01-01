<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { HeldStudio, TeamPage } from "../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickStudiosWords } from "../../../../lib/words/studios/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const w = pickStudiosWords(getWords().locale);
</script>

<svelte:head><title>{w.team.title((data.team ?? data.held.team).name)}</title></svelte:head>
{#if data.team}<TeamPage
    team={data.team}
    edits={data.edits}
    uses={data.uses}
    reload={() => invalidate("studio:team")}
  />
{:else}<HeldStudio {...data.held} />{/if}
