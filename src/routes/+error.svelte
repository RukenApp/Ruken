<!-- What shows in the frame when a page cannot (spec slice 1, criterion 5; the library's MessagePage, as Pages.stories
     draws "page missing"): an address that goes nowhere keeps its 404 and says so in plain words, and any other failure
     says it broke on our side. Either way there is one big way on, to the feed. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import MessagePage from "../lib/ui/MessagePage.svelte";
  import { getWords } from "../lib/ui/words.ts";

  const words = getWords();
  const missing = $derived(page.status === 404);
</script>

<div class="missing">
  <MessagePage
    icon={missing ? "search" : "flag"}
    title={missing ? words.notFound.title : words.pageBroke.title}
    line={missing ? words.notFound.line : words.pageBroke.line}
    action={words.notFound.home}
    onaction={() => goto(resolve("/"))}
  />
</div>

<style>
  /* The frame's top row and menu are already on screen, so the message centres in the room left between them, and a
     phone never has to scroll to reach its button. */
  .missing { display: contents; }
  .missing > :global(section.page) { min-height: calc(100vh - var(--top-row-height) - var(--menu-clear)); min-height: calc(100dvh - var(--top-row-height) - var(--menu-clear)); }
</style>
