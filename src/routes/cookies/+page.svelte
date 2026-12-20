<!-- Cookies (spec slice 1, criterion 11; site.html #cookiep): the short version, the person's choices (what always
     stays, and the two switches that write the consent record), the cookies we use and how long they last. -->
<script lang="ts">
  import CookieChoices from "../../features/pages/CookieChoices.svelte";
  import LongRead from "../../features/pages/LongRead.svelte";
  import { COOKIES_CHANGED } from "../../features/pages/changed.ts";
  import { pickLegalWords } from "../../lib/words/legal/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const words = getWords();
  const cookies = pickLegalWords(words.locale).cookiePage;
  const parts = (["choices", "use", "long"] as const).map((id) => ({ id, ...cookies[id] }));
</script>

<svelte:head><title>{cookies.title}</title></svelte:head>

<LongRead title={cookies.title} changed={makeFormat({ language: words.locale }).date(COOKIES_CHANGED)} short={cookies.short} {parts}>
  {#snippet more(id: string)}
    {#if id === "choices"}<CookieChoices start={data.consent} />{/if}
  {/snippet}
</LongRead>
