<!-- Xbox Game Pass decision tile and solid confirmation card (staff.html). -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { NOTE_LETTERS, asksForNote, reasonsFor, partsProblem, noteProblem } from "../checks/checks.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import PressError from "./PressError.svelte";
  import { pressed } from "./rooms/waiting.browser.ts";
  import { dayOf, momentOf, visit, type Review, type Reported } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Action = "accept" | "send-back" | "take-down" | "leave-up";
  let {
    view,
    played = true,
    onplay,
    action = $bindable(),
    phase = $bindable("ready"),
  }: {
    view: Review | Reported;
    /** Whether this person played the game that waits. Until they did, "Let it in" sends them to it. */
    played?: boolean;
    onplay?: () => void;
    action?: Action;
    phase?: string;
  } = $props();
  const { staff: w, checks, gameFiles } = pickMakerWords(getWords().locale);
  const all = pickStaffWords(getWords().locale),
    { own, notCall, rest, shell, locale } = all;
  const unplayed = $derived(action === "accept" && !played);
  const titles = { "send-back": w.send, "take-down": w.down, "leave-up": w.leave, accept: shell.sure };
  const decision = $derived("decision" in view ? view.decision : null);
  /** Why someone else decides, while there is still something to decide. */
  const theirs = $derived(decision?.day ? null : view.own);
  const call = $derived(
    decision &&
      all.record.did[decision.did](
        decision.by.actor === "person" ? (decision.by.actorName ?? shell.left) : shell[decision.by.actor],
        view.name,
      ),
  );
  /** Nothing here is anybody's to press once a call was made, but a game that is out can still be taken down. */
  const settled = $derived(!!decision && !view.canRemove && !theirs);
  /** What the scan flagged, while a person can still answer it. After that it is with the files. */
  const flagged = $derived("findings" in view && view.waiting ? (view.findings ?? []) : []);
  const list = $derived("reports" in view ? "/staff/reports" : "/staff/games");
  let language = $state(false),
    reason = $state(""),
    message = $state("");
  // svelte-ignore state_referenced_locally
  let choices = $state(
    ("parts" in view ? view.parts : []).map(part => ({ part, checked: false, reason: "", note: "" })),
  );
  const parts = $derived(
    choices
      .filter(c => c.checked)
      .map(({ part, reason, note }) => ({ part, reason, note: asksForNote(part, reason) ? note : null })),
  );
  const busy = $derived(phase === "deciding");
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>();
  function close() {
    action = undefined;
    if (phase === "failed") phase = "ready";
  }
  /** The card goes first: the game covers the whole screen, and gives the focus back to its own button. */
  async function playFirst() {
    close();
    await tick();
    onplay?.();
  }
  async function decide(order: Action) {
    if (busy) return;
    const problem = order === "send-back" ? partsProblem(parts) : order === "take-down" ? noteProblem(reason) : null;
    if (problem) {
      message = problem;
      phase = "failed";
      return;
    }
    phase = "deciding";
    try {
      const response = await timedFetch("/api" + list + "/" + view.slug, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ do: order, version: view.version, reason, parts }),
      });
      message = (await response.json()).says;
      phase = response.ok ? "decided" : response.status === 409 ? "conflict" : "failed";
      if (phase !== "failed") {
        action = undefined;
        pressed();
      }
    } catch {
      phase = "failed";
      message = w.failed;
    }
    await tick();
    giveFocus(said);
  }
</script>

<div inert={!!action}>
  <Tile title={theirs ? notCall : settled ? all.gameCase.decided : w.call}>
    {#if phase === "decided" || phase === "conflict"}
      <p role="status" tabindex="-1" bind:this={said}>{message}</p>
      <Button wide onclick={() => visit(list)}>{list === "/staff/reports" ? w.reports : w.queue}</Button>
    {:else}
      {#if decision}
        <p data-decision><b>{call}</b><br />{momentOf(decision.at, locale)}</p>
        {#if decision.day}<p>{all.gameCase.goesOut(dayOf(decision.day, locale))}</p>{/if}
      {/if}
      {#if theirs}<p>{own[theirs]}</p>{:else}
        {#if phase === "failed" && !action}<PressError text={message} />{/if}
        {#if flagged.length}<div class="flagged" data-flagged>
            <b>{gameFiles.flagged}</b>{#each flagged as finding (finding)}<p>{finding}</p>{/each}
          </div>{/if}
        {#if "waiting" in view && view.waiting}
          <Button wide state={busy ? "disabled" : "rest"} onclick={() => (action = "accept")}>{w.accept}</Button>
          <Button wide variant="quiet" state={busy ? "disabled" : "rest"} onclick={() => (action = "send-back")}>
            {w.send}
          </Button>
        {/if}
        {#if "reports" in view}
          <Button wide state={busy ? "disabled" : "rest"} onclick={() => (action = "leave-up")}>{w.leave}</Button>
        {/if}
        {#if view.canRemove}
          <Button
            wide
            variant={"reports" in view ? "quiet" : "danger"}
            state={busy ? "disabled" : "rest"}
            onclick={() => (action = "take-down")}
          >
            {w.down}
          </Button>
        {/if}
        {#if view.rest}<p>{rest[view.rest]}</p>{/if}
      {/if}
    {/if}
  </Tile>
</div>
{#if action}
  <Card
    open
    scrolls
    beside={action === "send-back" || action === "take-down"}
    look="solid"
    title={unplayed ? w.play : titles[action]}
    onclose={close}
    onlanguage={() => (language = true)}
  >
    <div class="decision" data-state={action}>
      {#if action === "send-back"}
        <p>{w.fix}</p>
        {#each choices as choice (choice.part)}
          {@const title = checks.parts[choice.part][0]}
          <Switch {title} bind:checked={choice.checked} />
          {#if choice.checked}
            <ChoiceList
              label={title}
              bind:value={choice.reason}
              choices={reasonsFor(choice.part).map(r => ({ value: r.code, title: r.staff }))}
            />
            {#if asksForNote(choice.part, choice.reason)}<TextArea
                label={w.reason}
                bind:value={choice.note}
                most={NOTE_LETTERS}
                rows={2}
              />{/if}
          {/if}
        {/each}
      {:else if action === "take-down"}
        <TextArea label={w.reason} bind:value={reason} most={NOTE_LETTERS} rows={3} />
      {:else if unplayed}<p>{checks.unplayed}</p>
      {:else if action === "accept" && "kind" in view}<p>{all.gameCase.letIn[view.kind](view.name)}</p>
      {:else}<p>{w.confirm(view.name)}</p>{/if}
    </div>
    {#snippet actions()}
      {#if unplayed}<Button wide onclick={playFirst}>{w.play}</Button>
      {:else}
        {#if phase === "failed"}<PressError text={message} />{/if}
        <Button
          wide
          variant={action === "take-down" ? "danger" : "main"}
          state={busy ? "busy" : "rest"}
          onclick={() => action && decide(action)}
        >
          {action === "accept" ? w.accept : action && titles[action]}
        </Button>
      {/if}
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .decision,
  .flagged {
    display: grid;
    gap: var(--space-2);
  }
  /* The parts of a game are a list to look down, so they stand close. */
  .decision[data-state="send-back"] {
    gap: 0;
  }
  .decision :global(.rk-switch button) {
    min-height: var(--target);
    padding-block: 0;
  }
  .flagged b {
    color: var(--coral-light);
    font-weight: var(--weight-strong);
  }
</style>
