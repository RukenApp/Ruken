<!-- What happens when someone's work was copied, and both ways to write about it. Reference: Linktree. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";
  import EmailLink from "./EmailLink.svelte";

  const words = pickContactWords(getWords().locale),
    w = words.copyright;
</script>

<div data-state="ready">
  <PageTop
    title={w.headline}
    line={w.intro}
    ways={[
      { label: w.tell, href: "/contact/copying" },
      { label: w.back, href: "/contact/put-back" },
    ]}
  />
  <div>
    {#each w.parts as { title, text } (title)}<Idea {title} {text} />{/each}
  </div>
  <p>{words.email} <EmailLink /></p>
</div>

<style>
  div:first-child {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
</style>
