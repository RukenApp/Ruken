<script lang="ts">
  import LockedPage from "../../features/pages/LockedPage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<LockedPage opens={data.opens} leaving={data.leaving} />
