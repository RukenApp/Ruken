<script lang="ts">
  import { LanguagesCase } from "../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<LanguagesCase view={data.view} />{/key}
