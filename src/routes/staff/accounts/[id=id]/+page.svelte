<script lang="ts">
  import { AccountPage } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<!-- One account's details never outlive it. -->
{#key data.view}<AccountPage view={data.view} />{/key}
