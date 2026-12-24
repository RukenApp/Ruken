<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { GamePageScreen } from "../../../../features/games/games.browser.ts";
  import { StorePage } from "../../../../features/store/store.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
</script>

<GamePageScreen game={data.game} inner="store"
  onback={() => goto(resolve("/g/[slug]", { slug: params.slug }))}
  visit={path => goto(path === "/search" ? resolve("/search") : resolve("/feed"))}>
  {#snippet store()}
    {#if data.game.state === "ready"}
      <StorePage store={data.store} retry={invalidateAll}
        onbuy={code => goto(resolve(`/g/[slug]/store?buy=${code}`, { slug: params.slug }), { shallow: true, replace: true, reset: false })} />
    {/if}
  {/snippet}
</GamePageScreen>
