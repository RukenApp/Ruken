<!-- What someone has of their own, where there is no page to put it on, with the way to another account they use. -->
<script lang="ts">
  import { page } from "$app/state";
  import type { ComponentProps } from "svelte";
  import { YouScreen } from "../features/you/you.browser.ts";
  import Later from "../lib/ui/Later.svelte";

  let props: Omit<ComponentProps<typeof YouScreen>, "name" | "onswitch"> = $props();
  let near = $state<{ x: number; y: number }>(),
    switching = $state(false);
</script>

<YouScreen
  {...props}
  name={page.data.using?.name}
  onswitch={page.data.switches
    ? at => {
        near = at;
        switching = true;
      }
    : undefined}
/>
<Later
  bind:open={switching}
  load={() => import("../features/studios/studios.browser.ts").then(studios => studios.useAs())}
  {near}
/>
