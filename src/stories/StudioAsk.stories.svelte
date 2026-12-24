<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { loadLineAsk } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Cards/Ask about a line" });
  const card = { statement: "nov", line: "fees:one", about: "Tax and payment fees", onsent: async () => {}, onclose: () => {} };
</script>

{#snippet ask(sample?: { says?: string; outcome?: string }, about = card.about)}
  {#await loadLineAsk() then LineAsk}<LineAsk {...card} {about} {sample} />{/await}
{/snippet}

<Story asChild name="empty">{@render ask()}</Story>
<Story asChild name="a long line">{@render ask({ says: "Why is this so much?" }, "Bartholomew Featherstonehaugh-Quinn of The Wonderfully Long Pixel Fern Workshop · 10%")}</Story>
<Story asChild name="no question typed">{@render ask({ outcome: "empty" })}</Story>
<Story asChild name="another one waits">{@render ask({ says: "Why?", outcome: "asked" })}</Story>
<Story asChild name="too many today">{@render ask({ says: "Why?", outcome: "many" })}</Story>
<Story asChild name="too late">{@render ask({ says: "Why?", outcome: "late" })}</Story>
<Story asChild name="signed out">{@render ask({ says: "Why?", outcome: "gone" })}</Story>
<Story asChild name="didn't send">{@render ask({ says: "Why?", outcome: "offline" })}</Story>
