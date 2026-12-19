<script lang="ts">
  import { MachineReport } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<MachineReport {...data} />{/key}
