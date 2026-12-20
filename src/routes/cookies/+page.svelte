<!-- Linktree reading page, site.html #cookiep. -->
<script lang="ts">
  import LongRead from "../../features/pages/LongRead.svelte";
  import PageHead from "../../features/pages/PageHead.svelte";
  import SiteFoot from "../../features/pages/SiteFoot.svelte";
  import { cookieParts } from "../../features/pages/long-read.ts";
  import { COOKIES_CHANGED } from "../../features/pages/changed.ts";
  import { pickLegalWords } from "../../lib/words/legal/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import CookieChoices from "../../features/pages/CookieChoices.svelte";
  import type { PageData } from "./$types";

  let { data }: { data: Pick<PageData, "consent"> } = $props();

  const words = pickLegalWords(getWords().locale);
  const copy = words.cookiePage;
  const changed = makeFormat({ language: words.locale }).date(COOKIES_CHANGED);
</script>

<PageHead title={copy.title} description={copy.short[0]} path="/cookies" />
<LongRead title={copy.title} {changed} short={copy.short} parts={cookieParts(words)}>
  {#snippet more(id: string)}
    {#if id === "choices"}<CookieChoices start={data.consent} />{/if}
  {/snippet}
  {#snippet footer()}<SiteFoot />{/snippet}
</LongRead>
