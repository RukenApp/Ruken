<!-- Game Pass language card. Only offer languages with a complete words file. -->
<script lang="ts">
  import LanguageCard from "../../lib/ui/LanguageCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { installed } from "../../lib/words/loading.ts";

  let { open = $bindable(false), solid = false, onclose }: { open: boolean; solid?: boolean; onclose?: () => void } = $props();
  const words = getWords();
  /** A language's name in its own words, starting with a capital: "Français". */
  const named = (language: string) => {
    const name = new Intl.DisplayNames([language], { type: "language" }).of(language) ?? language;
    return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
  };
  const options = installed.map(value => ({ value, label: named(value) }));
  let looking = $state("");
  let failed = $state(false);

  function pick(value: string) {
    const pair = "rk_lang=" + value;
    try {
      document.cookie = pair + "; Path=/; SameSite=Lax; Max-Age=31536000" + (location.protocol === "https:" ? "; Secure" : "");
      if (document.cookie.split("; ").includes(pair)) {
        open = false;
        if (value !== words.locale) location.reload();
        return;
      }
    } catch {
      // Browsers can deny cookie access entirely.
    }
    failed = true;
  }
</script>

<LanguageCard {solid} bind:open bind:looking onclose={() => { failed = false; looking = ""; onclose?.(); }} languages={options} picked={words.locale} now={failed ? "failed" : "rest"} onpick={pick} />
