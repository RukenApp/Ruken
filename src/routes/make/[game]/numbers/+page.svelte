<script lang="ts">
  import { NumbersRoom } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<NumbersRoom {...data} />{/key}
