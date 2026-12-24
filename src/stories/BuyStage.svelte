<!-- The buy card over a store that changes: each time the card reads it again, an address the tests answer says what is new. -->
<script lang="ts">
  import { untrack, type ComponentProps } from "svelte";
  import { loadBuyFlow } from "../features/store/store.browser.ts";

  type Flow = ComponentProps<Awaited<ReturnType<typeof loadBuyFlow>>>;
  let { first, game }: { first: NonNullable<Flow["extra"]>; game: Flow["game"] } = $props();
  let extra = $state.raw(untrack(() => first));
  async function refresh() {
    const response = await fetch("/stories/extra");
    if (!response.ok) throw new Error("The store didn't load");
    extra = { ...extra, ...await response.json() };
  }
</script>
{#await loadBuyFlow() then BuyFlow}<BuyFlow {extra} step="card" {game} {refresh} onclose={() => {}} />{/await}
