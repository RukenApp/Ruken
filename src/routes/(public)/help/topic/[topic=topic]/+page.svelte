<script lang="ts">
  import { wayFacts } from "../../../../../features/pages/json-ld.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import { pickHelpWords } from "../../../../../lib/words/help/index.ts";
  import PageHead from "../../../../../features/pages/PageHead.svelte";
  import HelpTopic from "../../../../../features/pages/help/HelpTopic.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead
  title={data.title}
  description={data.description}
  path={`/help/topic/${data.topic}`}
  facts={wayFacts([
    { name: pickHelpWords(getWords().locale).title, path: "/help" },
    { name: data.title, path: `/help/topic/${data.topic}` },
  ])}
/>
<HelpTopic topic={data.topic} pays={data.pays} chat={data.chat} />
