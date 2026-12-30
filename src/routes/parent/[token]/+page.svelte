<script lang="ts">
  import ParentAnswerPage from "../../../features/pages/ParentAnswerPage.svelte";
  import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  async function answer(choice: "yes" | "no" | "off") {
    const response = await fetch(location.pathname, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(choice),
      signal: AbortSignal.timeout(WAIT_BUDGET_MS),
    });
    if (!response.ok) throw new Error("Parent answer failed");
    return response.json();
  }
</script>

{#key data.details}
  <ParentAnswerPage details={data.details} {answer} />
{/key}
