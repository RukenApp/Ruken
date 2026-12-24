<script lang="ts">
  import { ListingCase } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<ListingCase view={data.view} />{/key}
