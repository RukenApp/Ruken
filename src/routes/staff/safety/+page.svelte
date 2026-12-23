<script lang="ts">
  import { Safety } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<Safety view={data.view} again={data.again} />{/key}
