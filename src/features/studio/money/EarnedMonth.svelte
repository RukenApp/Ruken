<!-- Xbox order history, studio.html#c-stmt -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { heldId, type EarnedMonth } from "../../money/money.browser.ts";
  import type { About } from "./ask.ts";
  import Asked from "./Asked.svelte";
  import Asking from "./Asking.svelte";
  import { downloadStatement } from "./download.ts";
  import { earnedTitle, moneyFormat } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let {
    page,
    onretry,
    onasked = async () => {},
  }: { page: EarnedMonth | null; onretry?: () => void; onasked?: () => Promise<void> } = $props();
  const { locale } = getWords(),
    w = pickMoneyWords(locale),
    e = w.earned,
    f = moneyFormat(locale);
  let heading = $state<HTMLElement>(),
    about = $state.raw<About>(),
    saving = $state(false),
    failed = $state(false);
  async function save() {
    if (!page || saving) return;
    saving = true;
    failed = false;
    try {
      await downloadStatement(resolve("/studio/creator/earned/[month=month]/file", { month: page.month }));
    } catch {
      failed = true;
    } finally {
      saving = false;
    }
  }
</script>

{#snippet row(one: EarnedMonth, line: string, title: string, cents: number)}
  {@const questions = one.questions.filter(q => q.line === line)}
  <div class="group">
    <span>{title}</span>
    <div class="split">
      <strong>{f.price(cents)}</strong>
      {#if one.mayAsk && questions.every(q => q.answer !== null)}
        <Button
          variant="link"
          aria-label={w.ask.about(title)}
          onclick={() =>
            (about = {
              statement: one.id,
              earnedMonth: one.month,
              line,
              title,
              amount: f.price(cents),
              held: !!heldId(line),
            })}
        >
          {w.ask.go}
        </Button>
      {/if}
    </div>
    <Asked {questions} />
  </div>
{/snippet}

<RoomTop href="/studio/creator/earned" label={e.title} say={e.back} />
<section
  class="studio rk-solid"
  data-earned="month"
  data-state={!page || failed ? "failed" : saving ? "busy" : "ready"}
>
  {#if !page}
    <h1>{e.title}</h1>
    <FailedState title={w.failed} line={w.connection} {onretry} />
  {:else}
    {@const month = f.monthYear(page.month)}
    <div class="group">
      <h1 bind:this={heading} tabindex="-1">{month}</h1>
      <p class="hint">{w.statement.final(f.day(page.finalOn))} {page.paid ? w.statement.paid(f.day(page.paid)) : ""}</p>
    </div>
    <div class="panel stack">
      <h2>{e.total}</h2>
      {#each page.lines as line (line.key)}{@render row(page, line.key, earnedTitle(line, w), line.cents)}{/each}
      <div class="split"><strong>{month}</strong><strong>{f.price(page.cents)}</strong></div>
      <Button
        wide
        variant="quiet"
        state={saving ? "busy" : failed ? "failed" : "rest"}
        busyWord={w.statement.saving}
        onclick={save}
      >
        <Icon name="dl" size="small" />{w.statement.save}
      </Button>
    </div>
    {#each page.holds as hold (hold.key)}
      <div class="panel group">
        <h2>{e.held}</h2>
        {@render row(page, hold.key, w.held.reasons[hold.reason], hold.cents)}
      </div>
    {/each}
    <Asked questions={page.questions.filter(q => heldId(q.line) && !page?.holds.some(h => h.key === q.line))} />
  {/if}
</section>
<Asking bind:about {onasked} heading={() => heading} />
{#if failed}<Toast message={w.statement.saveFailed} kind="note" ongone={() => (failed = false)} />{/if}
