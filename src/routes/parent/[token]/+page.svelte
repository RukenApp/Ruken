<script lang="ts">
  import ParentAnswerPage from "../../../features/pages/ParentAnswerPage.svelte";
  import { timedFetch } from "../../../lib/machines/budget.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  async function answer(choice: "yes" | "no" | "off") {
    const response = await timedFetch(location.pathname, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(choice),
    });
    if (!response.ok) throw new Error("Parent answer failed");
    return response.json();
  }
</script>

{#key data.details}
  <ParentAnswerPage details={data.details} {answer} />
{/key}
