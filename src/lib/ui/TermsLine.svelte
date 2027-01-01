<!-- What pressing a button agrees to, with both pages as links. It goes just above that button and names it. The spaces and the full stop are the
     language's own. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "./words.ts";

  let { button }: { button: string } = $props();
  const { gettingIn: w, common } = getWords();
</script>

{w.terms(button)}<a href={resolve("/(public)/terms")} target="_blank" rel="noopener">{w.termsLink}</a>{w.and}<a
  href={resolve("/(public)/privacy")}
  target="_blank"
  rel="noopener"
>
  {w.privacy}
</a>{common.sentence(w.agreed)}

<style>
  /* A longer name goes to the next line whole, clear of the other link. */
  a:not(:lang(en)) {
    white-space: nowrap;
  }
</style>
