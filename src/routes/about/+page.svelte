<script lang="ts">
  import Landing from "../../features/pages/landing/Landing.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<Landing posters={data.posters} signedIn={data.signedIn} />
