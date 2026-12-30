<!-- Money questions, from library parts (no mockup draws this room): what makers ask about a statement, the longest wait first and one's own last, each with the
     statement and one box for its answer. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Icon from "../../../lib/ui/Icon.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import { pressTeam } from "../rooms/people.browser.ts";
  import type { QuestionsView, StatementRow } from "../rooms/questions.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf } from "../views.ts";

  /** For the catalogue. */
  interface Sample {
    id: string;
    answer?: string;
    says?: string;
    saving?: boolean;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: QuestionsView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.questions,
    start = untrack(() => sample);
  /** What a press answered with, until the page is read again. */
  let fresh = $state.raw<QuestionsView>(),
    typed = $state<Record<string, string>>(start?.answer ? { [start.id]: start.answer } : {});
  let saving = $state(start?.saving ? start.id : ""),
    wrong = $state(start?.says ? { id: start.id, says: start.says } : null),
    toast = $state({ message: "", bad: false }),
    top: HTMLElement;
  const now = $derived(fresh ?? view);

  async function press(id: string) {
    if (saving) return;
    const answer = (typed[id] ?? "").trim();
    wrong = answer ? null : { id, says: w.empty };
    if (wrong) return;
    [saving, toast] = [id, { message: "", bad: false }];
    const said = await pressTeam<QuestionsView>("money/questions/" + id, "PUT", crypto.randomUUID(), { answer }, words);
    if (said.now) fresh = said.now;
    else if (said.gone || said.late) {
      await onagain();
      fresh = undefined;
    }
    saving = "";
    await tick();
    if (now.rows.some(one => one.id === id)) {
      wrong = { id, says: said.says ?? words.failed };
      return;
    }
    // With no answer to the press, a question that is gone from the list was answered all the same.
    const bad = !!said.says && !("late" in said && said.late);
    toast = { message: bad ? said.says! : w.sent, bad };
    giveFocus(top, { preventScroll: true });
  }
</script>

{#snippet line({ says, more, cents, asked }: StatementRow, total = false)}
  <li class:total class:asked data-asked={asked}>
    <span>
      {#if asked}<span class="hint">{w.here}</span>{/if}{says}{#if more}<span class="hint">{more}</span>{/if}
    </span><strong>{cents}</strong>
  </li>
{/snippet}

<StaffPage
  {onback}
  title={w.title}
  over={desk.title}
  room="money"
  back="/staff/money"
  phase={saving ? "saving" : now.rows.length ? "ready" : "empty"}
>
  <div class="tiles" tabindex="-1" bind:this={top}>
    {#if now.missing}<p role="alert" data-missing>{w.missing(now.missing)}</p>{/if}
    {#if now.rows.length}
      <p>{w.line}</p>
      <p class="hint" data-waiting>{desk.ruken.lines.questions(now.n)}</p>
    {/if}
    {#each now.rows as one (one.id)}
      <article data-question={one.id} data-state={one.own ? "own" : "waiting"}>
        <Tile
          title={w.one([one.name ?? words.shell.left, one.studio].filter(Boolean).join(" · "), one.month, one.about)}
        >
          <p class="says">{one.says}</p>
          {#if one.held}<p class="hint" data-held>{one.held}</p>{/if}
          <p class="hint">{w.asked(dayOf(one.askedAt, locale))}</p>
          <details>
            <summary>{one.posting ? w.posting : w.statement}<Icon name="down" size="small" /></summary>
            <h3>{one.month} · {one.statement.studio}</h3>
            <ul>
              {#each one.statement.lines as row, at (at)}{@render line(row)}{/each}{@render line(
                one.statement.total,
                true,
              )}
            </ul>
            {#if one.statement.people.length}<ul>
                {#each one.statement.people as row, at (at)}{@render line(row)}{/each}
              </ul>{/if}
          </details>
          {#if one.own}<p>{w.own}</p>
          {:else if now.can}
            <TextArea
              label={w.label}
              hint={one.posting ? w.private : w.hint}
              most={now.most}
              disabled={saving === one.id}
              error={wrong?.id === one.id ? wrong.says : undefined}
              bind:value={() => typed[one.id] ?? "", value => (typed[one.id] = value)}
              oninput={() => (wrong = null)}
            />
            <div>
              <Button
                variant="quiet"
                state={saving === one.id ? "busy" : saving ? "disabled" : "rest"}
                busyWord={words.shell.saving}
                onclick={() => press(one.id)}
              >
                {w.send}
              </Button>
            </div>
          {/if}
        </Tile>
      </article>
    {:else}
      {#if !now.missing}<EmptyState icon="check" title={w.none} line={w.noneLine} />{/if}
    {/each}
  </div>
</StaffPage>
{#if toast.message}<Toast
    message={toast.message}
    kind={toast.bad ? "note" : "plain"}
    ongone={() => (toast = { message: "", bad: false })}
  />{/if}

<style>
  .tiles {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .tiles:focus {
    outline: none;
  }
  p,
  h3 {
    margin: 0;
  }
  h3 {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .says {
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  li .hint {
    display: block;
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--target-small);
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  details[open] summary :global(.icon) {
    transform: rotate(180deg);
  }
  ul {
    display: grid;
    margin: 0 0 var(--space-3);
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-3);
    padding-block: var(--space-2);
    border-top: var(--thin-line) solid var(--wash);
  }
  li strong {
    font-variant-numeric: tabular-nums;
  }
  .asked {
    padding-inline: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt);
  }
  .total {
    font-weight: var(--weight-strong);
  }
</style>
