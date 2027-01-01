<!-- A wrong address: a visitor sees it in the public pages' frame, and a member in the app's, as the root's error page. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import ErrorPage from "../../features/pages/ErrorPage.svelte";
  import PublicFrame from "../../features/pages/frame/PublicFrame.svelte";

  const feed = () => goto(resolve("/feed"));
</script>

{#if page.data.signedIn === true}
  <div class="missing"><ErrorPage status={page.status} onhome={feed} /></div>
{:else}
  <!-- Signing in leads to the feed. Coming back here would only say again that nothing is here. -->
  <PublicFrame path={page.url.pathname} next="/feed" signedIn={false}>
    <ErrorPage status={page.status} onhome={feed} />
  </PublicFrame>
{/if}

<style>
  /* As the root's error page: centred in the room between the app's top row and menu. */
  .missing {
    display: contents;
  }
  .missing > :global(section.page) {
    min-height: calc(100vh - var(--top-row-height) - var(--menu-clear));
    min-height: calc(100dvh - var(--top-row-height) - var(--menu-clear));
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .missing > :global(section.page) {
      gap: var(--space-2);
      padding-block: var(--space-2);
    }
  }
</style>
