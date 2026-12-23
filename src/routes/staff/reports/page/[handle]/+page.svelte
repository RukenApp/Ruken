<script lang="ts">
  import { PageCase } from "../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<!-- One case keeps its place when it is read again, as after a picture on it was locked. -->
{#key data.view.handle}<PageCase view={data.view} />{/key}
