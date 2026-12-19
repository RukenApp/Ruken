<script lang="ts">
  import { CaseScreen } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<CaseScreen view={data.view} />{/key}
