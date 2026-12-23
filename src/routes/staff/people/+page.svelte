<script lang="ts">
  import { Team } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<Team view={data.view} />{/key}
