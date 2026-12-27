<script lang="ts">
  import PageHead from "../../../features/pages/PageHead.svelte";
  import HelpHome from "../../../features/pages/help/HelpHome.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead title={data.title} description={data.description} path="/help" />
<HelpHome pays={data.pays} chat={data.chat} />
