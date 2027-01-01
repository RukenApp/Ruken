<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { page } from "$app/state";
  import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
  import type { LayoutProps } from "./$types";
  let { data, params, children }: LayoutProps = $props();

  /** Where the game's own words stand. The other pages here show none of them. */
  const READ = ["/g/[slug]", "/g/[slug]/updates", "/g/[slug]/achievements"];
  const wants = $derived(
    data.translate && READ.includes(page.route.id ?? "") ? params.slug + " " + data.translate : "",
  );
  // Asked once for each page and language, whatever came of it, so a page that can't be translated doesn't ask on and on.
  const asked: Record<string, true> = {};
  $effect(() => {
    const key = wants,
      { slug } = params;
    if (!key || asked[key]) return;
    asked[key] = true;
    let left = false;
    const again = () => (left ? undefined : invalidate("game:words"));
    void fetch(`/api/games/${slug}/translation`, { method: "POST" })
      .then(({ status }) => {
        if (status === 200) return again();
        // Somebody else asked a moment ago, so theirs is read once it is there. It takes up to 22 seconds.
        if (status === 202) for (const wait of [1, 2.5]) setTimeout(() => void again(), wait * WAIT_BUDGET_MS);
      })
      .catch(() => {});
    return () => {
      left = true;
    };
  });
</script>

{@render children()}
