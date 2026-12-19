<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/state";
  import { resolve } from "$app/paths";
  import { PlayScreen } from "../../../features/play/play.browser.ts";
  import { GrownUpGate } from "../../../features/games/games.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const back = () => goto(resolve("/g/[slug]", { slug: data.slug! }), { replace: true });
  $effect(() => {
    if (data.gate?.initial !== "waiting") return;
    const poll = setInterval(() => void invalidateAll(), 3000);
    return () => clearInterval(poll);
  });
</script>

{#if data.gate}
  <GrownUpGate {...data.gate} onclose={back} onplay={() => invalidateAll()} />
{:else if data.play}
  {#key data.play.session.id}<PlayScreen {...data.play} playFrom={page.state.playFrom} onback={back} />{/key}
{/if}
