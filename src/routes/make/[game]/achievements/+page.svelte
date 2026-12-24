<script lang="ts">
  import { AchievementsRoom } from "../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<AchievementsRoom {...data} />
