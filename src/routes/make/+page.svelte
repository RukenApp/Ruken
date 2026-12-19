<script lang="ts">
  import { YourGames } from "../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data, form }: PageProps = $props();
</script>

<YourGames {...data} problem={form?.problem} />
