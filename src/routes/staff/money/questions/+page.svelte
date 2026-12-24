<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { MoneyQuestions } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<MoneyQuestions view={data.view} onagain={invalidateAll} />
