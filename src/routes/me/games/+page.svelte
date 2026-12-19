<script lang="ts">
  import { LibraryScreen } from "../../../features/you/you.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<LibraryScreen {...data.screen} />
