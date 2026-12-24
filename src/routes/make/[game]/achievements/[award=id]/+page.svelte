<script lang="ts">
  import { AchievementScreen } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.award.id}<AchievementScreen {...data} />{/key}
