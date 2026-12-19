<script lang="ts">
  import { ToCheck } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<ToCheck view={data.view} />{/key}
