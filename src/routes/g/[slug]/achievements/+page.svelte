<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { GamePageScreen } from "../../../../features/games/games.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
</script>

<GamePageScreen
  game={data.game}
  inner="achievements"
  Achievements={data.Achievements}
  onback={() => goto(resolve("/g/[slug]", { slug: params.slug }))}
  visit={path => goto(path === "/search" ? resolve("/search") : resolve("/feed"))}
/>
