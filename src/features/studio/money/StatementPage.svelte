<!-- The App Store's Payments and reports, studio.html#statement -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import { WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";
  import Button from "../../../lib/ui/Button.svelte";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { QUESTION_DAYS, type StatementPage } from "../../money/money.browser.ts";
  import { lineWords, moneyFormat, partGoes, statementLede } from "./written.ts";
  import "../studio.css";

  type Saved = "saved" | "failed" | null;
  let { statement, trying = false, onretry, onasked = async () => {}, sample = null }: {
    /** Null when it didn't load. */
    statement: StatementPage | null; trying?: boolean; onretry?: () => void; /** Reads the statement again, with the question that was just sent. */ onasked?: () => Promise<void>;
    /** For the catalogue: what became of the last file. */
    sample?: Saved;
  } = $props();
  const { locale } = getWords(), all = pickMoneyWords(locale), { statement: w, ask } = all, f = moneyFormat(locale);
  let saving = $state(false), saved = $state<Saved>(untrack(() => sample));
  /** The line someone asks about, while its card is open. */
  let about = $state.raw<{ line: string; title: string }>(), sent = $state(false), heading = $state<HTMLElement>();

  const name = (person: string | null) => person ?? w.left;
  /** A game's name is only needed when there is more than one. */
  const games = $derived(new Set(statement?.lines.flatMap(({ game }) => game ?? [])).size > 1);

  const asked = (key: string) => statement?.questions.filter(({ line }) => line === key) ?? [];
  async function reload() {
    await onasked();
    about = undefined;
    sent = true;
    void giveLostFocus(() => heading);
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

{#snippet go(line: string, title: string)}
  {#if statement?.mayAsk && asked(line).every(({ answer }) => answer !== null)}
    <Button variant="link" aria-label={ask.about(title)} onclick={() => { sent = false; about = { line, title }; }}>{ask.go}</Button>
  {/if}
{/snippet}
{#snippet told(line: string)}
  {#each asked(line) as { says, answer, answeredOn }, at (at)}
    <div class="asked" data-asked={answer === null ? "waiting" : "answered"}>
      <p>{ask.yours(says)}</p>
      <p class="hint">{answer !== null && answeredOn ? ask.answered(f.day(answeredOn)) : ask.asked}</p>
      {#if answer !== null}<p>{answer}</p>{/if}
    </div>
  {/each}
{/snippet}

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
      <h1 bind:this={heading} tabindex="-1">{f.monthYear(statement.month)}</h1>
      <p class="hint">{statementLede(statement, all, f)}</p>
    </div>
    <div class="panel group">
      <h2>{w.made(name(statement.studio))}</h2>
      <ul>
        {#each statement.lines as line (line.key)}
          {@const { title, more } = lineWords(line, all, f)}
          <li class="asks" data-line="plain">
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
            {@render go(line.key, title)}
            {@render told(line.key)}
          </li>
        {/each}
        <li class="line total" data-total><strong>{w.total(name(statement.studio))}</strong><strong>{f.price(statement.cents)}</strong></li>
      </ul>
      {#if statement.finalOn && !statement.mayAsk}<p class="hint">{ask.late(QUESTION_DAYS)}</p>{/if}
    </div>
    <div class="panel group" data-shared>
      <h2>{w.shared}</h2>
      {#if statement.cents < 0}<p class="hint">{w.below}</p>{/if}
      <ul>
        {#each statement.people as person (person.key)}
          {@const where = partGoes(person, !!statement.paid, all)}
          {@const title = w.person(person.you ? w.you(name(person.name)) : name(person.name), f.percent(person.percent))}
          <li class="asks">
            <div class="line">
              <div>
                <span>{title}</span>
                {#if where}<p class="hint">{where}</p>{/if}
              </div>
              <strong>{f.price(person.cents)}</strong>
            </div>
            {@render go(person.key, title)}
            {@render told(person.key)}
          </li>
        {/each}
      </ul>
      <div><Button variant="quiet" state={saving ? "busy" : saved === "failed" ? "failed" : "rest"} busyWord={w.saving} onclick={save}><Icon name="dl" size="small" />{w.save}</Button></div>
    </div>
  {/if}
</section>

{#if statement && about}
  {#await import("./LineAsk.svelte") then { default: LineAsk }}
    <LineAsk statement={statement.id} line={about.line} about={about.title} onsent={reload} onclose={() => about = undefined} />
  {:catch}<Toast message={ask.failed} kind="note" ongone={() => about = undefined} />{/await}
{/if}
{#if sent}<Toast message={ask.sent} ongone={() => sent = false} />{/if}
{#if saved}
  {#key saved}<!-- Only the browser knows when the file is there. --><Toast message={saved === "saved" ? w.saving : w.saveFailed} kind={saved === "saved" ? "plain" : "note"} stays={sample !== null} />{/key}
{/if}

<style>
  .panel :global(.button.quiet) { background: var(--felt); }
  ul { display: grid; margin: 0; padding: 0; list-style: none; }
  li + li { border-top: var(--thin-line) solid var(--wash); }
  .line { display: grid; grid-template-columns: minmax(0, 1fr) auto var(--icon-small); align-items: center; gap: var(--space-2) var(--space-3); min-height: var(--target-small); padding-block: var(--space-2); }
  /* What is asked about a line stands under it, and the way to ask at its end. */
  .asks { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; }
  .asks :global(.button.link) { min-width: var(--target-small); }
  .asked { display: grid; grid-column: 1 / -1; gap: var(--space-1); padding: var(--space-2) var(--space-3); margin-bottom: var(--space-3); border-radius: var(--radius-box); background: var(--felt); overflow-wrap: anywhere; }
  .asked p { margin: 0; white-space: pre-line; }
  .line strong:last-of-type { text-align: right; font-variant-numeric: tabular-nums; }
  [data-shared] .line { grid-template-columns: minmax(0, 1fr) auto; }
  .game { display: block; }
  summary { cursor: pointer; }
  summary::-webkit-details-marker { display: none; }
  .turns { display: grid; color: var(--sage); }
  details[open] .turns { transform: rotate(180deg); }
  details p { padding-bottom: var(--space-3); }
</style>
