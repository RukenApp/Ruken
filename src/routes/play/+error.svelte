<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { loadGamePageScreen } from "../../features/games/games.browser.ts";
  import ErrorPage from "../../features/pages/ErrorPage.svelte";
  const home = () => goto(resolve("/feed"));
</script>

{#if page.status === 404}
  {#await loadGamePageScreen() then GamePageScreen}
    <GamePageScreen
      game={page.error?.gone ?? { state: "missing" }}
      onback={home}
      visit={() => goto(page.error?.gone ? resolve("/feed") : resolve("/search"))}
    />
  {:catch}
    <ErrorPage status={404} onhome={home} />
  {/await}
{:else}
  <ErrorPage status={page.status} onhome={home} />
{/if}
