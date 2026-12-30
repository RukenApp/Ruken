<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { moneyFormat, StatementPage } from "../../../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../../../lib/words/money/index.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let trying = $state(false);
  const { locale } = getWords(),
    w = pickMoneyWords(locale);
  const title = $derived(
    data.statement
      ? w.statement.tab(moneyFormat(locale).monthYear(data.statement.month), data.statement.studio ?? w.statement.left)
      : w.title,
  );
  async function retry() {
    trying = true;
    await invalidate("studio:money");
    trying = false;
  }
</script>

<svelte:head><title>{title}</title></svelte:head>
<StatementPage statement={data.statement} {trying} onretry={retry} onasked={() => invalidate("studio:money")} />
