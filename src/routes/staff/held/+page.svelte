<script lang="ts">
  import { Held } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<Held view={data.view} />{/key}
