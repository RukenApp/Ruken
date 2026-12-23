<!-- "Ask us to look again" about a game that was sent back or taken down (studio.html #appealp, .link). -->
<script lang="ts">
  import { deserialize } from "$app/forms";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { loadLookAgain, type AppealState } from "../actions/actions.browser.ts";

  let { slug, look, byAi = false }: { slug: string; look: AppealState; /** A machine made the first call, so any person may look. */ byAi?: boolean } = $props();
  const { rooms: r } = pickMakerWords(getWords().locale);

  async function ask(words: string) {
    const body = new FormData();
    body.set("words", words);
    const response = await fetch("/make/" + slug + "/check?/look-again", { method: "POST", body,
      headers: { accept: "application/json", "x-sveltekit-action": "true" }, signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
    const result = deserialize<{ asked: true }, { problem: string }>(await response.text());
    // A game that was sent back waits again, so its page is another one now.
    if (result.type === "success" || result.type === "failure" && result.status === 409) location.assign("/make/" + slug);
    return { status: result.type === "success" ? 200 : result.status ?? 0, problem: result.type === "failure" ? result.data?.problem : undefined };
  }
</script>

{#await loadLookAgain() then LookAgain}<LookAgain kind="game" known={look} to={ask} line={byAi ? r.askLine : undefined} asked={byAi ? r.askedLine : undefined} />{/await}
