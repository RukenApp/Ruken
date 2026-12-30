<!-- Practice (staff.html #practice): a past case, the person's own call, then what the team did. Nothing here is real.
     Reference: Xbox Game Pass tiles, with one main action. -->
<script lang="ts">
  import { tick as shown, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import KeepClear from "./KeepClear.svelte";
  import PostWords from "./PostWords.svelte";
  import { told } from "./record-lines.ts";
  import {
    PRACTICE_CALLS,
    type PracticeAnswer,
    type PracticeCall,
    type PracticeView,
  } from "./rooms/first-week.browser.ts";
  import { howAddress } from "./rooms/how.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let {
    view,
    onback,
    sample,
  }: {
    view: PracticeView;
    onback?: () => void;
    /** For the catalogue. */ sample?: { answer?: PracticeAnswer; saving?: PracticeCall; says?: string };
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.practice,
    maker = pickMakerWords(locale).staff.maker;
  const first = untrack(() => sample);
  let now = $state.raw(untrack(() => view)),
    answer = $state.raw(first?.answer),
    saving = $state(first?.saving),
    says = $state(first?.says ?? "");
  let heading = $state<HTMLElement>(),
    result = $state<HTMLElement>();

  const past = $derived(now.now),
    calls = $derived(PRACTICE_CALLS[past?.kind === "game" ? "game" : "post"]);
  const phase = $derived(answer ? "answered" : saving ? "saving" : past ? "ready" : "done");
  const team = $derived(answer && told(answer.line, words));
  const named = (call: string) => w.calls[call as PracticeCall] ?? call;
  const home = "/staff/first-week";

  async function call(mine: PracticeCall) {
    if (saving || !past) return;
    saving = mine;
    says = "";
    try {
      const response = await send("/api/staff/practice", { method: "POST", body: { case: past.id, call: mine } }, ((
        url,
        init,
      ) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      if (response.ok || response.status === 409) {
        const said = (await response.json()) as PracticeAnswer | { says: string };
        // The case has changed since the page was read, so the next one takes its place.
        if ("says" in said) return visit("/staff/practice");
        answer = said;
      } else says = response.status === 429 ? words.shell.limited : words.shell.nogo;
    } catch {
      says = words.failed;
    }
    saving = undefined;
    await shown();
    if (answer) giveFocus(result);
    else giveFocus(document.querySelector<HTMLElement>(`[data-call="${mine}"]`));
  }

  async function next() {
    now = answer!.next;
    answer = undefined;
    await shown();
    scrollTo(0, 0);
    giveFocus(heading, { preventScroll: true });
  }
</script>

<KeepClear />
<StaffPage {onback} title={w.title} room="practice" back={home} {phase}>
  {#if past}
    <p>{w.at(now.done + 1, now.of)} · {w.line}</p>
    <h1 tabindex="-1" bind:this={heading}>{past.kind === "game" ? w.game(past.game) : w.report}</h1>
    {#if past.kind === "game"}
      <Tile title={past.game}>
        {#if past.picture}<img src={past.picture} alt="" />{/if}
        <div>
          <small>{maker}</small>
          <p>{past.maker}</p>
        </div>
        {#each past.rows as { title, value } (title)}<div>
            <small>{title}</small>
            <p>{value}</p>
          </div>{/each}
      </Tile>
    {:else}
      <PostWords post={past} />
    {/if}
  {:else}
    <h1 tabindex="-1" bind:this={heading}>{now.done ? w.done : w.title}</h1>
    {#if now.done}
      <p>{w.score(now.same, now.done)}</p>
      <Button wide onclick={() => visit(home)}>{w.back}</Button>
    {:else}<EmptyState icon="clock" title={w.none} action={w.back} onaction={() => visit(home)} />{/if}
  {/if}
  {#snippet side()}
    {#if past && answer && team}
      <div class="result" role="status" tabindex="-1" bind:this={result}>
        <Tile title={answer.call === answer.team ? w.same : w.other}>
          <b>{w.team(named(answer.team))}</b>
          <p>
            {team.said}{#if team.why}: {team.why}{/if}
          </p>
          <Button wide onclick={() => (answer!.next.now ? next() : visit(home))}>
            {answer.next.now ? w.next : w.back}
          </Button>
          <Button variant="link" onclick={() => visit(howAddress(past.kind === "game" ? "to-check" : "reports"))}>
            {w.rule}
          </Button>
        </Tile>
      </div>
    {:else if past}
      <Tile title={words.call}>
        {#if says}<FieldError text={says} />{/if}
        {#each calls as one, i (one)}
          <Button
            wide
            variant={i ? "quiet" : "main"}
            data-call={one}
            state={saving === one ? "busy" : saving ? "disabled" : "rest"}
            busyWord={words.shell.saving}
            onclick={() => call(one)}
          >
            {w.calls[one]}
          </Button>
        {/each}
      </Tile>
    {/if}
  {/snippet}
</StaffPage>

<style>
  h1,
  .result {
    outline: none;
  }
  b {
    font-weight: var(--weight-strong);
  }
  img {
    width: 100%;
    display: block;
    border-radius: var(--radius-field);
  }
</style>
