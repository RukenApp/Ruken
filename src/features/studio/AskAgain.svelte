<!-- "Ask us to look again" about a game staff sent back or took down (studio.html #appealp, .link). -->
<script lang="ts">
  import { deserialize } from "$app/forms";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { loadLookAgain, type AppealState } from "../actions/actions.browser.ts";

  let { slug, look }: { slug: string; look: AppealState } = $props();

  /** The game moved on while its page was open, so the page is an old one. */
  let old = false;
  const reload = () => location.assign("/make/" + slug);

  async function ask(words: string) {
    const body = new FormData();
    body.set("words", words);
    const response = await fetch("/make/" + slug + "/check?/look-again", { method: "POST", body,
      headers: { accept: "application/json", "x-sveltekit-action": "true" }, signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
    const result = deserialize<{ asked: true }, { problem: string }>(await response.text());
    // A game that was sent back waits again, so its page is another one now.
    if (result.type === "success") reload();
    old = result.type === "failure" && result.status === 409;
    return { status: result.type === "success" ? 200 : result.status ?? 0, problem: result.type === "failure" ? result.data?.problem : undefined };
  }
</script>

{#await loadLookAgain() then LookAgain}<LookAgain kind="game" known={look} to={ask} onclose={() => { if (old) reload(); }} />{/await}
