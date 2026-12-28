<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { LazyGrownUpGate } from "../../../features/games/games.browser.ts";
  import { PlayScreen } from "../../../features/play/play.browser.ts";
  import { TryStage } from "../../../features/playtest/playtest.browser.ts";
  import MessagePage from "../../../lib/ui/MessagePage.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickTryWords } from "../../../lib/words/tries/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const w = pickTryWords(getWords().locale);
  const back = () => goto(resolve("/g/[slug]", { slug: data.slug! }), { replace: true });
  $effect(() => {
    if (data.gate?.initial !== "waiting") return;
    const poll = setInterval(() => void invalidateAll(), 3000);
    return () => clearInterval(poll);
  });
</script>

{#if data.stopped}
  <MessagePage icon="link" title={w.stopped} line={w.old} action={w.find} onaction={() => goto(resolve("/feed"))} />
{:else if data.gate}
  <LazyGrownUpGate {...data.gate} onclose={back} onplay={() => invalidateAll()} />
{:else if data.play}
  <!-- No store and no reporter: nothing they earn or buy here is kept, so nothing is sent. -->
  {#key data.play.session.id}<TryStage><PlayScreen {...data.play} onback={back} /></TryStage>{/key}
{/if}
