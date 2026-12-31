<script lang="ts">
  import AgreePage from "../../features/pages/AgreePage.svelte";
  import type { PageProps } from "./$types";

  let { form }: PageProps = $props();
</script>

<AgreePage failed={form?.failed ?? false} />
