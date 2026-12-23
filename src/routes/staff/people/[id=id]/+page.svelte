<script lang="ts">
  import { TeamPerson } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<TeamPerson view={data.view} />{/key}
