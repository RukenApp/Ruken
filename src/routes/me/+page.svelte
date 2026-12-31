<script lang="ts">
  import { page } from "$app/state";
  import Later from "../../lib/ui/Later.svelte";
  import ProfilePage from "../ProfilePage.svelte";
  import { YouScreen } from "../../features/you/you.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let near = $state<{ x: number; y: number }>(),
    switching = $state(false);
</script>

{#if data.profile}
  <ProfilePage {data} />
{:else}
  <YouScreen
    {...data.screen}
    name={page.data.using?.name}
    onswitch={page.data.switches
      ? at => {
          near = at;
          switching = true;
        }
      : undefined}
  />
  <Later bind:open={switching} load={() => import("../../features/studios/UseAs.svelte")} {near} />
{/if}
