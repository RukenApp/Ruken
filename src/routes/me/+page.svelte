<script lang="ts">
  import ProfilePage from "../ProfilePage.svelte";
  import { YouScreen } from "../../features/you/you.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#if data.profile}
  <ProfilePage {data} />
{:else}
  <YouScreen {...data.screen} />
{/if}
