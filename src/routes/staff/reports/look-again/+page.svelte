<script lang="ts">
  import { Appeals } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<Appeals view={data.view} />{/key}
