<!-- What works on Ruken for someone with a disability, what doesn't yet, and where to say so. Reference: Linktree. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickContactWords } from "../../../lib/words/contact/index.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";
  import Ticks from "../Ticks.svelte";

  const w = pickContactWords(getWords().locale).access;
</script>

<div data-state="ready">
  <PageTop title={w.headline} line={w.intro} ways={[{ label: w.tell, href: "/contact/access" }]} />
  <div>
    <Idea title={w.works.title}><Ticks lines={w.works.lines} /></Idea>
    <Idea title={w.not.title}><Ticks lines={w.not.lines} icon="info" /></Idea>
  </div>
</div>

<style>
  div:first-child {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
</style>
