<script lang="ts">
  import { PostCase } from "../../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<PostCase view={data.view} />{/key}
