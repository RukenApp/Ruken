<script lang="ts">
  import WaitingPage from "../../features/pages/WaitingPage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<WaitingPage name={data.name} byEmail={data.byEmail} date={data.date} />
