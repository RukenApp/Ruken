<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { GamePageScreen } from "../../features/games/games.browser.ts";
  import ErrorPage from "../../features/pages/ErrorPage.svelte";
</script>

{#if page.status === 404}
  <GamePageScreen
    game={page.error?.gone ?? { state: "missing" }}
    onback={() => goto(resolve("/feed"))}
    visit={() => goto(page.error?.gone ? resolve("/feed") : resolve("/search"))}
  />
{:else}
  <ErrorPage status={page.status} onhome={() => goto(resolve("/feed"))} />
{/if}
