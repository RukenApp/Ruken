<script lang="ts">
  import { page } from "$app/state";
  import Write from "../../../../features/pages/contact/Write.svelte";
  import PageHead from "../../../../features/pages/PageHead.svelte";
  import { FIELDS } from "../../../../features/letters/letters.browser.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../../lib/words/contact/index.ts";
  import type { PageProps } from "./$types";

  let { params }: PageProps = $props();
  const w = pickContactWords(getWords().locale);
  const text = $derived(w.kinds[params.kind]);
</script>

<PageHead title={text.title} description={text.lines[0]} path={`/contact/${params.kind}`} />
{#key params.kind}
  <Write kind={params.kind} about={page.url.searchParams.get("about")?.slice(0, FIELDS.where) ?? ""} />
{/key}
