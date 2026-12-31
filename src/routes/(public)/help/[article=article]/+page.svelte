<script lang="ts">
  import { topicOf } from "../../../../features/pages/help/articles.ts";
  import { wayFacts } from "../../../../features/pages/json-ld.ts";
  import { getWords } from "../../../../lib/ui/words.ts";
  import { pickHelpWords } from "../../../../lib/words/help/index.ts";
  import PageHead from "../../../../features/pages/PageHead.svelte";
  import HelpAnswer from "../../../../features/pages/help/HelpAnswer.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const w = pickHelpWords(getWords().locale);
  const topic = $derived(topicOf(data.article, null));
</script>

<PageHead
  title={data.title}
  description={data.description}
  path={`/help/${data.article}`}
  facts={wayFacts([
    { name: w.title, path: "/help" },
    { name: w.topics[topic], path: `/help/topic/${topic}` },
    { name: data.title, path: `/help/${data.article}` },
  ])}
/>
<HelpAnswer article={data.article} from={data.from} pays={data.pays} chat={data.chat} />
