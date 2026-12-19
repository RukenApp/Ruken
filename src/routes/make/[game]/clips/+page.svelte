<script lang="ts">
  import { ClipsRoom, QuestionScreen } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}
  {#if data.initial}
    <QuestionScreen question="clips" {...data} />
  {:else}
    <ClipsRoom {...data} />
  {/if}
{/key}
