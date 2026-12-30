<script lang="ts">
  import { Find } from "../../../features/staff/staff.browser.ts";
  import type { PageProps, Snapshot } from "./$types";
  let { data }: PageProps = $props();
  let screen: ReturnType<typeof Find> | undefined = $state();
  /** Back from an account finds the same people again. */
  export const snapshot: Snapshot<string> = {
    capture: () => screen?.kept() ?? "",
    restore: typed => screen?.again(typed),
  };
</script>

<Find bind:this={screen} view={data.view} />
