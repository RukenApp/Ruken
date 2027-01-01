<script lang="ts">
  import OwnRows from "../OwnRows.svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<OwnRows {...data.screen} />
