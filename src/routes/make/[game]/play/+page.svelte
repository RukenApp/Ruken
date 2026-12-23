<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { GrownUpGate } from "../../../../features/games/games.browser.ts";
  import { PlayScreen } from "../../../../features/play/play.browser.ts";
  import { createReporter } from "../../../../features/kit/kit.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const back = () => goto(resolve("/make/[game]/check", { game: data.slug }), { replace: true });
  $effect(() => {
    if (data.gate?.initial !== "waiting") return;
    const poll = setInterval(() => void invalidateAll(), 3000);
    return () => clearInterval(poll);
  });
</script>

{#if data.gate}
  <GrownUpGate {...data.gate} onclose={back} onplay={() => invalidateAll()} />
{:else}
  {#key data.play.session.id}<PlayScreen {...data.play} reporter={createReporter} onback={back} />{/key}
{/if}
