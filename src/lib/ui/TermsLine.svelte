<!-- What joining agrees to, with both pages as links. The spaces and the full stop are the language's own. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { getWords } from "./words.ts";
  import { gapIn } from "../words/together.ts";

  const { gettingIn: w, common, locale } = getWords(),
    gap = gapIn(locale);
</script>

{w.terms}{gap}<a href={resolve("/(public)/terms")} target="_blank" rel="noopener">{w.termsLink}</a>{gap}{w.and}{gap}<a
  href={resolve("/(public)/privacy")}
  target="_blank"
  rel="noopener"
>
  {w.privacy}
</a>{common.sentence("")}

<style>
  /* A longer name goes to the next line whole, clear of the other link. */
  a:not(:lang(en)) {
    white-space: nowrap;
  }
</style>
