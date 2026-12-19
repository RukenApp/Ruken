<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { MakerPageScreen } from "../../features/profiles/profiles.browser.ts";
  import ErrorPage from "../../features/pages/ErrorPage.svelte";
</script>

{#if page.status === 404}
  <MakerPageScreen profile={{ state: "gone" }} onhome={() => goto(resolve("/feed"))} />
{:else}
  <ErrorPage status={page.status} onhome={() => goto(resolve("/feed"))} />
{/if}
