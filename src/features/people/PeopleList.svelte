<!-- Xbox Game Pass settings card with Linktree person rows. -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import PersonRow from "../../lib/ui/PersonRow.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { changeLimit } from "./change.ts";
  import type { LimitKind, ListedPerson, ListProps } from "./people.browser.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let { onback, onclose, onlanguage, sample }: ListProps = $props();
  const { list, menu, toast } = pickPeopleWords(getWords().locale);
  /** Nobody can be restricted any more. The tab is there for whoever still has someone in it. */
  let restricts = $state(untrack(() => sample?.kind === "restrict"));
  const tabs = $derived([
    { value: "block", label: list.blocked },
    { value: "mute", label: list.muted },
    ...(restricts ? [{ value: "restrict", label: list.restricted }] : []),
  ]);
  const labels = { block: menu.unblock, mute: menu.unmute, restrict: menu.unrestrict };
  const messages = { block: toast.unblocked, mute: list.unmuted, restrict: toast.unrestricted };
  type Page = { people: ListedPerson[]; next: string | null; restricts: boolean };
  type Attempt = { kind: LimitKind; person: ListedPerson; on: boolean; key: string };
  const initial = untrack(() => sample);
  let kind = $state<LimitKind>(initial?.kind ?? "block");
  let status = $state<NonNullable<ListProps["sample"]>["state"]>(initial?.state ?? "loading");
  let people = $state(initial?.people ?? []);
  let next = $state<string | null>(null);
  let pending = $state<Attempt>();
  let feedback = $state<{ attempt: Attempt; failed: boolean }>();
  let panel: HTMLDivElement;
  let request = 0;
  let returnTo: HTMLButtonElement | undefined;
  let shortcut = false;

  async function load(cursor: string | null = null) {
    const id = ++request;
    const before = people.length;
    const retry = status === "failed";
    status = cursor ? "more" : "loading";
    const query = "kind=" + kind + (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");
    try {
      const response = await timedFetch("/api/people/limits?" + query);
      if (!response.ok) throw new Error();
      const page: Page = await response.json();
      if (request !== id) return;
      people = cursor ? [...people, ...page.people] : page.people;
      next = page.next;
      if (page.restricts) restricts = true;
      status = people.length || next ? "ready" : "empty";
    } catch {
      if (request !== id) return;
      status = cursor ? "more-failed" : "failed";
    }
    if (cursor || retry) {
      await tick();
      if (request === id) focusRow(before);
    }
  }

  onMount(() => {
    if (!initial) void load();
    const dialog = panel.closest("dialog");
    function back(event: Event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      onback();
    }
    dialog?.addEventListener("cancel", back, true);
    return () => {
      request++;
      dialog?.removeEventListener("cancel", back, true);
    };
  });

  function select(value: string) {
    if (value !== "block" && value !== "mute" && value !== "restrict") return;
    if (kind === value) return;
    kind = value;
    if (initial) return;
    request++;
    people = [];
    next = null;
    feedback = undefined;
    // A quick trip back to the saving tab must read after the write.
    if (pending?.kind === kind) status = "loading";
    else void load();
  }

  function focusRow(index: number) {
    const buttons = panel.querySelectorAll<HTMLButtonElement>(".entry button");
    const target =
      buttons[index] ??
      panel.querySelector<HTMLButtonElement>(".more button, .empty button") ??
      buttons[index - 1] ??
      panel.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    target?.focus();
    return target ?? undefined;
  }

  function remove(person: ListedPerson) {
    const retry = feedback?.failed && feedback.attempt;
    const same = retry && !retry.on && retry.kind === kind && retry.person.handle === person.handle;
    void save(same ? retry : { person, kind, on: false, key: crypto.randomUUID() });
  }

  async function save(attempt: Attempt) {
    if (pending || status === "more") return;
    const { person, on, key, kind: target } = attempt;
    returnTo = undefined;
    shortcut = false;
    pending = attempt;
    feedback = undefined;
    try {
      await changeLimit(person.handle, { kind: target, on }, key);
      if (kind !== target || !panel) return;
      if (!on && target !== "restrict")
        feedback = { attempt: { ...attempt, on: true, key: crypto.randomUUID() }, failed: false };
      if (status === "loading") {
        void load();
        return;
      }
      const index = people.findIndex(row => row.handle === person.handle);
      if (on) people = [person, ...people.filter(row => row.handle !== person.handle)];
      else people = people.filter(row => row.handle !== person.handle);
      status = people.length || next ? "ready" : "empty";
      pending = undefined;
      await tick();
      if (panel) {
        returnTo = focusRow(on ? 0 : index);
        shortcut = !on && !!returnTo;
      }
    } catch {
      if (kind !== target || !panel) return;
      if (status === "loading") void load();
      feedback = { attempt, failed: true };
      await tick();
      giveFocus(panel?.closest("dialog")?.querySelector<HTMLButtonElement>(".toast button"));
    } finally {
      pending = undefined;
    }
  }

  function dismissFeedback() {
    if (document.activeElement?.closest(".notice")) returnTo?.focus();
    feedback = undefined;
  }

  function reachFeedback(event: KeyboardEvent) {
    if (!feedback || !returnTo?.isConnected) return;
    const button = panel.closest("dialog")?.querySelector<HTMLButtonElement>(".toast button");
    if (!button) return;
    if (event.key === "ArrowUp" && event.target === button) {
      event.preventDefault();
      returnTo.focus({ focusVisible: true });
    } else if (event.key === "ArrowDown" && event.target === returnTo && shortcut) {
      event.preventDefault();
      shortcut = false;
      button.focus({ focusVisible: true });
    } else if (event.key === "ArrowDown" && event.target instanceof HTMLElement && panel.contains(event.target)) {
      // In landscape the sticky toast can be nearer than the next row below the fold.
      const row = event.target.closest(".entry");
      if (!row) return;
      const nextRow =
        row.nextElementSibling?.querySelector<HTMLButtonElement>("button") ??
        panel.querySelector<HTMLButtonElement>(".more button");
      if (nextRow) {
        event.preventDefault();
        nextRow.focus({ focusVisible: true });
      }
    }
  }
</script>

<svelte:window onkeydowncapture={reachFeedback} onfocusoutcapture={() => (shortcut = false)} />
<Card open look="solid" title={list.title} {onback} {onclose} {onlanguage}>
  <div bind:this={panel} id="speople" data-state={status} data-kind={kind}>
    <div class="tabs"><Tabs {tabs} label={list.title} value={kind} onchange={select} /></div>
    {#if status === "loading"}
      <Skeleton />
    {:else if status === "failed"}
      <EmptyState
        icon="nowifi"
        title={list.failed}
        line={list.connection}
        action={list.retry}
        onaction={() => load()}
      />
    {:else if status === "empty"}
      <EmptyState icon="you" title={list.empty} line={list.hint} />
    {:else}
      <div class="rows">
        {#each people as person (person.handle)}
          <div class="entry">
            <PersonRow
              plain
              name={person.name}
              address={"ruken.io/@" + person.handle}
              face={person.photo ?? undefined}
            />
            {#if !person.photo}<span class="initial" aria-hidden="true">{Array.from(person.name)[0]}</span>{/if}
            <Button
              variant="quiet"
              state={(pending?.person.handle ?? initial?.busy) === person.handle
                ? "busy"
                : pending || initial?.busy || status === "more"
                  ? "disabled"
                  : "rest"}
              onclick={() => remove(person)}
            >
              {labels[kind]}
            </Button>
          </div>
        {/each}
      </div>
      {#if next || status === "more" || status === "more-failed"}
        <div inert={!!pending}>
          <LoadMore
            now={status === "more" ? "loadingMore" : status === "more-failed" ? "moreFailed" : "ready"}
            onmore={() => load(next)}
            onretry={() => load(next)}
          />
        </div>
      {/if}
    {/if}
  </div>
  {#snippet actions()}
    {#if feedback}
      {@const notice = feedback}
      <div class="notice">
        <Toast
          stays={notice.failed}
          ongone={dismissFeedback}
          kind={notice.failed ? "failed" : "undo"}
          message={notice.failed ? menu.failed : messages[notice.attempt.kind](notice.attempt.person.name)}
          onretry={() => save(notice.attempt)}
          onundo={() => save(notice.attempt)}
        />
      </div>
    {/if}
  {/snippet}
</Card>

<style>
  #speople {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  /* The bumpers look for a visible tab strip, even deep in a paged list. */
  .tabs {
    position: sticky;
    top: var(--window-top);
    z-index: var(--layer-top);
    background: var(--felt);
  }
  .entry :global(button) {
    scroll-margin-top: calc(var(--target-big) + var(--window-top));
  }
  #speople :global(.rk-tabs) {
    max-width: none;
  }
  #speople :global(.rk-tab[data-state="active"]) {
    background: var(--chalk);
    color: var(--felt-deep);
  }
  #speople :global(.rk-tab svg) {
    display: none;
  }
  /* Keep Try again above the sticky hints so focus never scrolls it out from under a press. */
  #speople[data-state="failed"] :global(.mark) {
    display: none;
  }
  #speople[data-state="failed"] :global(.empty) {
    background: var(--felt-raised);
    border-radius: var(--radius-card);
  }
  #speople[data-state="failed"] :global(.button) {
    background: var(--pay);
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    #speople[data-state="failed"] :global(.empty) {
      gap: var(--space-2);
      padding: var(--space-2);
    }
  }
  .rows {
    background: var(--felt-raised);
    border-radius: var(--radius-button);
  }
  .entry {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding: var(--space-2);
  }
  .entry + .entry {
    border-top: var(--thin-line) solid var(--wash);
  }
  .entry :global(.person) {
    border: 0;
  }
  .entry :global(.who) {
    gap: var(--space-2);
    padding-left: 0;
  }
  .entry :global(.words > *) {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .entry :global(.button) {
    background: var(--felt);
    padding: 0 var(--space-3);
    font-size: var(--text-md);
  }
  .initial {
    position: absolute;
    left: var(--space-2);
    width: var(--face);
    text-align: center;
    color: var(--felt-deep);
    font-weight: var(--weight-strong);
  }
  .notice {
    width: 100%;
    overflow-wrap: anywhere;
  }
  .notice :global(.toast) {
    position: static;
    transform: none;
    max-width: 100%;
    width: 100%;
  }
</style>
