<!-- Game Pass language card. Only offer languages with a complete words file. -->
<script lang="ts">
  import { page } from "$app/state";
  import LanguageCard from "../../lib/ui/LanguageCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { installed } from "../../lib/words/loading.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  let {
    open = $bindable(false),
    solid = false,
    onclose,
  }: { open: boolean; solid?: boolean; onclose?: () => void } = $props();
  const words = getWords();
  /** A language's name in its own words, starting with a capital: "Français". */
  const named = (language: string) => {
    const name = new Intl.DisplayNames([language], { type: "language" }).of(language) ?? language;
    return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
  };
  const options = installed.map(value => ({ value, label: named(value) }));
  let looking = $state("");
  let failed = $state(false),
    saving = $state(false);

  /** Kept on their account, which also sets this browser's cookie. "nobody" once they aren't signed in any more. */
  async function keep(language: string) {
    try {
      const response = await timedFetch("/api/accounts/settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ step: "language", language }),
      });
      if (response.status === 403) return "nobody";
      return response.ok && (await response.json()).outcome === "saved" ? "saved" : "failed";
    } catch {
      return "failed";
    }
  }

  async function pick(value: string) {
    if (saving) return;
    failed = false;
    if (page.data.hasAccount) {
      saving = true;
      const kept = await keep(value);
      saving = false;
      if (kept === "saved") {
        open = false;
        if (value !== words.locale) location.reload();
        return;
      }
      if (kept === "failed") return void (failed = true);
    }
    const pair = "rk_lang=" + value;
    try {
      document.cookie =
        pair + "; Path=/; SameSite=Lax; Max-Age=31536000" + (location.protocol === "https:" ? "; Secure" : "");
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

<LanguageCard
  {solid}
  bind:open
  bind:looking
  onclose={() => {
    failed = false;
    looking = "";
    onclose?.();
  }}
  languages={options}
  picked={words.locale}
  now={saving ? "saving" : failed ? "failed" : "rest"}
  onpick={pick}
/>
