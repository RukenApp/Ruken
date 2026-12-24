<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { HeldPlays } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { month, game } = $derived(data.view);
</script>

<!-- Another game starts with nothing ticked. -->
{#key game && month + game.id}<HeldPlays view={data.view} onagain={invalidateAll} onvisit={query => goto(resolve(`/staff/money-held/plays?${query}`), { replace: true, reset: false })} />{/key}
