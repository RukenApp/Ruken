<!-- Every page sits in the app's frame (src/features/shell/Frame.svelte), with the library's tokens and fonts. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import "../lib/ui/tokens.css";
  import Frame from "../features/shell/Frame.svelte";
  import { words } from "../lib/words/en.ts";

  let { children }: { children: Snippet } = $props();
</script>

<svelte:head><title>{words.wordmark.name}</title></svelte:head>

<Frame>{@render children()}</Frame>
