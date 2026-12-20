<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickHelpWords } from "../../lib/words/help/index.ts";

  const app = getWords();
  const w = pickHelpWords(app.locale);
</script>

<div class="missing">
  <MessagePage icon="search" title={page.status === 404 ? w.missing : app.pageBroke.title}
    line={page.status === 404 ? w.moved : app.pageBroke.line} action={w.home} onaction={() => goto(resolve("/help"))} />
</div>

<style>
  .missing { display: contents; }
  .missing > :global(section.page) { min-height: calc(100vh - var(--top-row-height) - var(--menu-clear)); min-height: calc(100dvh - var(--top-row-height) - var(--menu-clear)); }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .missing > :global(section.page) { gap: var(--space-2); padding-block: var(--space-2); }
  }
</style>
