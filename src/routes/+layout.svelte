<!-- Every page sits in the app's frame (src/features/shell/Frame.svelte), with the library's tokens and fonts, and
     speaks the language the person's browser asks for (English when Ruken doesn't have it). -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import "../lib/ui/tokens.css";
  import { setWords } from "../lib/ui/index.ts";
  import { pickWords } from "../lib/words/index.ts";
  import Frame from "../features/shell/Frame.svelte";
  import type { LayoutData } from "./$types";

  let { children, data }: { children: Snippet; data: LayoutData } = $props();

  // Set once per page load: the context lives as long as this layout.
  // svelte-ignore state_referenced_locally
  const words = setWords(pickWords(data.languages));
</script>

<svelte:head><title>{words.wordmark.name}</title></svelte:head>

<Frame>{@render children()}</Frame>
