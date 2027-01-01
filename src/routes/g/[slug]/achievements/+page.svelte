<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { GamePageScreen } from "../../../../features/games/games.browser.ts";
  import type { PageProps } from "./$types";
  let { data, params }: PageProps = $props();
  // Asks for what isn't in their language yet, if they read another one than English.
  $effect(() => data.translated?.ask(params.slug, data.translate, () => invalidate("game:words", true)));
</script>

<GamePageScreen
  game={data.translated?.asAsked(data.game) ?? data.game}
  note={data.translated?.note}
  inner="achievements"
  Achievements={data.Achievements}
  onback={() => goto(resolve("/g/[slug]", { slug: params.slug }))}
  visit={path => goto(path === "/search" ? resolve("/search") : resolve("/feed"))}
/>
