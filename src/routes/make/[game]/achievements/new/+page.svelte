<script lang="ts">
  import { AchievementQuestion } from "../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<AchievementQuestion {...data} step="name" award={null} />
