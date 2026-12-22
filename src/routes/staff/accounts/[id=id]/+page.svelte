<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { AccountPage } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let searched = $state(false);
  afterNavigate(({ from }) => { searched = from?.route.id === "/staff/find"; });
</script>

<!-- One account's details never outlive it. Back goes to the search it was opened from, with what that found. -->
{#key data.view}<AccountPage view={data.view} onback={searched ? () => history.back() : undefined} />{/key}
