<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { HeldPlays } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  const { month, game, creator, studio } = $derived(data.view);
</script>

<!-- Ticks belong to one game or one creator in one studio and month. -->
{#key `${month}:${studio?.id}:${game?.id ?? creator?.id}`}
  <HeldPlays
    view={data.view}
    onagain={invalidateAll}
    onvisit={query => goto(resolve(`/staff/money-held/plays?${query}`), { replace: true, reset: false })}
  />
{/key}
