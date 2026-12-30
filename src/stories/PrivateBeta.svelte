<!-- What is inside, as it is while Ruken is invite only: a page learns it from the root layout's data. Not part of the library. -->
<script lang="ts">
  import { onDestroy, untrack, type Snippet } from "svelte";
  import { page } from "$app/state";
  import { getWords } from "../lib/ui/words.ts";
  import { betaWords } from "../lib/words/invites/front.ts";

  let {
    waiting = false,
    children,
  }: { /** Someone on the wait list looks around. */ waiting?: boolean; children: Snippet } = $props();
  Object.assign(page, {
    data: {
      inviteOnly: true,
      waiting: untrack(() => waiting),
      beta: betaWords(
        getWords().locale,
        untrack(() => waiting),
      ),
    },
  });
  onDestroy(() => Object.assign(page, { data: {} }));
</script>

{@render children()}
