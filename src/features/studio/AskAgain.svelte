<!-- "Ask us to look again" about a game staff sent back or took down (studio.html #appealp, .link). -->
<script lang="ts">
  import { deserialize } from "$app/forms";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { loadLookAgain, type AppealState } from "../actions/actions.browser.ts";

  let { slug, look }: { slug: string; look: AppealState } = $props();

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

{#await loadLookAgain() then LookAgain}<LookAgain kind="game" known={look} to={ask} />{/await}
