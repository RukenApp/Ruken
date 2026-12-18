<script lang="ts">
  import { DonePage } from "../../../features/membership/membership.browser.ts";
  import type { PageData } from "./$types";
  let { data }: { data: PageData } = $props();
</script>

<DonePage clips={data.clips} game={data.game} />
