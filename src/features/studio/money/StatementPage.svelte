<!-- The App Store's Payments and reports, studio.html#statement -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
  import Button from "../../../lib/ui/Button.svelte";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { StatementPage } from "../../money/money.browser.ts";
  import { lineWords, moneyFormat } from "./written.ts";
  import "../studio.css";

  type Saved = "saved" | "failed" | null;
  let { statement, trying = false, onretry, sample = null }: {
    /** Null when it didn't load. */
    statement: StatementPage | null; trying?: boolean; onretry?: () => void;
    /** For the catalogue: what became of the last file. */
    sample?: Saved;
  } = $props();
  const { locale } = getWords(), all = pickMoneyWords(locale), { statement: w } = all, f = moneyFormat(locale);
  let saving = $state(false), saved = $state<Saved>(untrack(() => sample));

  const name = (person: string | null) => person ?? w.left;
  /** A game's name is only needed when there is more than one. */
  const games = $derived(new Set(statement?.lines.flatMap(({ game }) => game ?? [])).size > 1);
  const lede = $derived(statement ? [
    statement.finalOn && w.final(f.day(statement.finalOn)), statement.paid ? w.paid(f.day(statement.paid)) : statement.coming && w.coming(f.day(statement.coming)),
  ].filter(Boolean).join(" ") : "");
  /** Where someone's part went, goes, or why it waits. */
  function goes({ name: who, way, mine, waits }: StatementPage["people"][number]) {
    if (waits) return (waits === "no-way" ? all.others.noWay : all.others.waits)(name(who));
    return [way && (way.kind === "bank" ? statement?.paid ? w.paidBank : w.toBank : statement?.paid ? w.paidWallet : w.toWallet)(way.last4), mine && w[mine]].filter(Boolean).join(" · ");
  }

  async function save() {
    if (!statement || saving) return;
    saving = true;
    saved = null;
    try {
      const response = await fetch(resolve("/studio/money/statements/[statement=id]/file", { statement: statement.id }), { signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
      const file = response.ok && response.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1];
      if (!file) throw new Error(String(response.status));
      const link = document.createElement("a"), href = URL.createObjectURL(await response.blob());
      Object.assign(link, { href, download: file }).click();
      setTimeout(() => URL.revokeObjectURL(href), WAIT_BUDGET_MS);
      saved = "saved";
    } catch { saved = "failed"; } finally { saving = false; }
  }
</script>

<section class="studio rk-solid" data-statement={statement ? "ready" : "failed"} data-state={!statement ? "failed" : saving ? "busy" : "ready"}>
  <div class="split">
    <a href={resolve("/studio/money")}><Icon name="back" />{all.back}</a>
    {#if statement}<span class="hint">{name(statement.studio)}</span>{/if}
  </div>
  {#if !statement}
    <h1>{all.title}</h1>
    <FailedState title={w.failed} line={all.connection} {trying} {onretry} />
  {:else}
    <div class="group">
      <h1>{f.monthYear(statement.month)}</h1>
      <p class="hint">{lede}</p>
    </div>
    <div class="panel group">
      <h2>{w.made(name(statement.studio))}</h2>
      <ul>
        {#each statement.lines as line (line.key)}
          {@const { title, more } = lineWords(line, all, f)}
          <li data-line="plain">
            {#snippet inside()}
              <span>{title}{#if games && line.game}<span class="hint game">{line.game}</span>{/if}</span>
              <strong>{f.price(line.cents)}</strong>
            {/snippet}
            {#if more}
              <details>
                <summary class="line">{@render inside()}<span class="turns"><Icon name="down" size="small" /></span></summary>
                <p class="hint">{more}</p>
              </details>
            {:else}<div class="line">{@render inside()}</div>{/if}
          </li>
        {/each}
        <li class="line total" data-total><strong>{w.total(name(statement.studio))}</strong><strong>{f.price(statement.cents)}</strong></li>
      </ul>
    </div>
    <div class="panel group" data-shared>
      <h2>{w.shared}</h2>
      {#if statement.cents < 0}<p class="hint">{w.below}</p>{/if}
      <ul>
        {#each statement.people as person, at (at)}
          {@const where = goes(person)}
          <li class="line">
            <div>
              <span>{w.person(person.you ? w.you(name(person.name)) : name(person.name), f.percent(person.percent))}</span>
              {#if where}<p class="hint">{where}</p>{/if}
            </div>
            <strong>{f.price(person.cents)}</strong>
          </li>
        {/each}
      </ul>
      {#if statement.fake}<p data-fake>{all.held.fake(f.price(statement.fake))}</p>{/if}
      <div><Button variant="quiet" state={saving ? "busy" : saved === "failed" ? "failed" : "rest"} busyWord={w.saving} onclick={save}><Icon name="dl" size="small" />{w.save}</Button></div>
    </div>
  {/if}
</section>

{#if saved}
  {#key saved}<!-- Only the browser knows when the file is there. --><Toast message={saved === "saved" ? w.saving : w.saveFailed} kind={saved === "saved" ? "plain" : "note"} stays={sample !== null} />{/key}
{/if}

<style>
  .panel :global(.button.quiet) { background: var(--felt); }
  ul { display: grid; margin: 0; padding: 0; list-style: none; }
  li + li { border-top: var(--thin-line) solid var(--wash); }
  .line { display: grid; grid-template-columns: minmax(0, 1fr) auto var(--icon-small); align-items: center; gap: var(--space-2) var(--space-3); min-height: var(--target-small); padding-block: var(--space-2); }
  .line strong:last-of-type { text-align: right; font-variant-numeric: tabular-nums; }
  [data-shared] .line { grid-template-columns: minmax(0, 1fr) auto; }
  .game { display: block; }
  summary { cursor: pointer; }
  summary::-webkit-details-marker { display: none; }
  .turns { display: grid; color: var(--sage); }
  details[open] .turns { transform: rotate(180deg); }
  details p { padding-bottom: var(--space-3); }
</style>
