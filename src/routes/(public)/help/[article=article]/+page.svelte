<script lang="ts">
  import PageHead from "../../../../features/pages/PageHead.svelte";
  import HelpAnswer from "../../../../features/pages/help/HelpAnswer.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead title={data.title} description={data.description} path={`/help/${data.article}`} />
<HelpAnswer article={data.article} from={data.from} pays={data.pays} chat={data.chat} />
