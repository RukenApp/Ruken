<script lang="ts">
  import OwnRows from "../OwnRows.svelte";
  import ProfilePage from "../ProfilePage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

{#if data.profile}<ProfilePage {data} />{:else}<OwnRows {...data.screen} />{/if}
