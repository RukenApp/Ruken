<script lang="ts">
  import Contact from "../../../features/pages/contact/Contact.svelte";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const w = pickContactWords(getWords().locale);
</script>

<PageHead title={w.title} description={w.description} path="/contact" />
<Contact signedIn={data.signedIn} />
