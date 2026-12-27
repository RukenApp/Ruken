<script lang="ts">
  import { AcceptedScreen, FixList, GameHome, GameLooks } from "../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}
  {#if data.looks}
    <GameLooks game={data.game} />
  {:else if data.accepted !== null}
    <AcceptedScreen game={data.game} count={data.accepted} />
  {:else if data.fixes.length && (data.game.state === "sent_back" || data.game.parts.length || data.game.other || data.fixes.some(f => !f.fixed))}
    <FixList {...data} />
  {:else}
    <GameHome {...data} />
  {/if}
{/key}
