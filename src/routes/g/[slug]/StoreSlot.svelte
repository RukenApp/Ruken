<script lang="ts">
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { StoreTile } from "../../../features/store/store.browser.ts";
  import type { PageData } from "./$types";
  import type { Go } from "./go.ts";
  let { go = goto }: { go?: Go } = $props();
  const store = $derived((page.data as PageData).storeTile);
  const params = $derived({ slug: page.params.slug! });
</script>

{#if store}
  <StoreTile
    {store}
    retry={invalidateAll}
    onall={() => go(resolve("/g/[slug]/store", params))}
    onbuy={code => go(resolve(`/g/[slug]/store?buy=${code}`, params))}
  />
{/if}
