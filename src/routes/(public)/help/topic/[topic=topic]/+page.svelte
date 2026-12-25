<script lang="ts">
  import PageHead from "../../../../../features/pages/PageHead.svelte";
  import HelpTopic from "../../../../../features/pages/help/HelpTopic.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead title={data.title} description={data.description} path={`/help/topic/${data.topic}`} />
<HelpTopic topic={data.topic} pays={data.pays} chat={data.chat} />
