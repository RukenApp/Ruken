<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { loadLineAsk } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Cards/Ask about a line" });
  const line = { statement: "nov", line: "fees:one", title: "Tax and payment fees · Moss Garden", amount: "−$40.00" },
    card = { onsent: async () => {}, onclose: () => {} };
</script>

{#snippet ask(
  sample?: { says?: string; outcome?: string },
  about: Omit<typeof line, "amount"> & { amount?: string; held?: boolean } = line,
)}
  {#await loadLineAsk() then LineAsk}<LineAsk {...card} {about} {sample} />{/await}
{/snippet}

<Story asChild name="empty">{@render ask()}</Story>
<Story asChild name="a long line">
  {@render ask(
    { says: "Why is this so much?" },
    {
      ...line,
      title: "Bartholomew Featherstonehaugh-Quinn of The Wonderfully Long Pixel Fern Workshop · 10%",
      amount: "$11,768,000.00",
    },
  )}
</Story>
<Story asChild name="held money">
  {@render ask({}, { statement: "nov", line: "held:one", title: "$412.00 waits while we look", held: true })}
</Story>
<Story asChild name="no question typed">{@render ask({ outcome: "empty" })}</Story>
<Story asChild name="another one waits">{@render ask({ says: "Why?", outcome: "asked" })}</Story>
<Story asChild name="too many today">{@render ask({ says: "Why?", outcome: "many" })}</Story>
<Story asChild name="too late">{@render ask({ says: "Why?", outcome: "late" })}</Story>
<Story asChild name="signed out">{@render ask({ says: "Why?", outcome: "gone" })}</Story>
<Story asChild name="didn't send">{@render ask({ says: "Why?", outcome: "offline" })}</Story>
