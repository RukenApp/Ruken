<!-- What other people made that Ruken is built with, and where their licenses are. Reference: Linktree. -->
<script lang="ts">
  import { hides } from "../../../lib/ui/hides.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";

  const { licenses: w, about } = pickCompanyWords(getWords().locale);
  // scripts/licenses.ts makes the files. The apps' two stay up for people who have an app, also while the downloads are hidden.
  const parts = $derived([
    { ...w.site, href: "/licenses-site.txt" },
    ...(hides("apps")
      ? []
      : [
          { ...w.computer, href: "/licenses-computer.txt" },
          { ...w.phone, href: "/licenses-phone.txt" },
        ]),
    { ...w.code, href: about.github },
  ]);
</script>

<div data-state="ready">
  <PageTop title={w.headline} line={w.intro} />
  <div>
    {#each parts as { title, text, way, href } (href)}<Idea {title} {text} way={{ label: way, href }} />{/each}
    <Idea title={w.names.title} text={w.names.text} />
  </div>
</div>

<style>
  div:first-child {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
</style>
