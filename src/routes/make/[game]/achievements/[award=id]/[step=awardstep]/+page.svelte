<script lang="ts">
  import { AchievementQuestion } from "../../../../../../features/studio/studio.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data}<AchievementQuestion {...data} />{/key}
