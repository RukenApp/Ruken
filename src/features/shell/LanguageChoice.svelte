<!-- Game Pass language card. Only offer languages with a complete words file. -->
<script lang="ts">
  import LanguageCard from "../../lib/ui/LanguageCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { languages } from "../../lib/words/index.ts";

  let { open = $bindable(false), solid = false, onclose }: { open: boolean; solid?: boolean; onclose?: () => void } = $props();
  const words = getWords();
  const options = [...languages].map(([value, language]) => ({ value, label: language.language.name }));
  let looking = $state("");
  let failed = $state(false);

  function pick(value: string) {
    const pair = "rk_lang=" + value;
    try {
      document.cookie = pair + "; Path=/; SameSite=Lax; Max-Age=31536000" + (location.protocol === "https:" ? "; Secure" : "");
      if (document.cookie.split("; ").includes(pair)) {
        open = false;
        if (languages.get(value) !== words) location.reload();
        return;
      }
    } catch {
      // Browsers can deny cookie access entirely.
    }
    failed = true;
  }
</script>

<LanguageCard {solid} bind:open bind:looking onclose={() => { failed = false; looking = ""; onclose?.(); }} languages={options} picked={words.locale} now={failed ? "failed" : "rest"} onpick={pick} />
