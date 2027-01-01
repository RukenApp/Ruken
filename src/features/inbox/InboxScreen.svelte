<!-- Xbox Game Pass activity list, inside the shared frame. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { AS_HEADER, checkAccount, shownAccount } from "../../lib/machines/account.ts";
  import { page } from "$app/state";
  import { pickInboxWords } from "../../lib/words/inbox/index.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import InboxRow from "./InboxRow.svelte";
  import { notice, type InboxPage, type InboxFilter, type InboxRow as Row } from "./rows.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  type More = "idle" | "loading" | "failed";
  let {
    inbox = null,
    state: view,
    filter = "everything",
    more = "idle",
    onback,
    onalerts,
    onfilter,
    onretry,
    follow,
  }: {
    inbox?: InboxPage | null;
    state: "loading" | "ready" | "empty" | "nomatch" | "failed" | "signedout";
    filter?: InboxFilter;
    more?: More;
    onback?: () => void;
    onalerts?: () => void;
    onfilter?: (value: InboxFilter) => Promise<void>;
    onretry?: () => Promise<void>;
    /** Following back who this row is about. */
    follow?: (row: Row) => { on: boolean; phase: "rest" | "saving"; tap: () => void };
  } = $props();
  const { locale, common } = getWords();
  const w = pickInboxWords(locale),
    own = pickProfileWords(locale),
    { ago } = pickTalkWords(locale);
  const filters = (["everything", "answers", "games"] as const).filter(
    // Nobody can answer them while there are no reviews, talks and questions.
    one => one !== "answers" || !(["reviews", "talks", "help"] as const).every(hides),
  );
  let screen: HTMLElement;
  let pending = $state<InboxFilter>();
  let busy = $derived(!!pending || view === "loading");
  // Refreshing the menu count can replace the inbox object without loading a new page.
  const pageKey = $derived(
    inbox
      ? `${filter}\0${inbox.asOf}\0${inbox.seenAt}\0${inbox.next ?? ""}\0${inbox.rows.length}\0${inbox.rows[0]?.key ?? ""}`
      : "",
  );
  let rows = $derived.by(() => {
    void pageKey;
    return untrack(() => inbox?.rows ?? []);
  });
  let next = $derived.by(() => {
    void pageKey;
    return untrack(() => inbox?.next);
  });
  let status = $derived<More>(pageKey ? more : "idle");
  let groups = $derived(
    inbox
      ? [true, false].map(fresh => ({
          fresh,
          title: fresh ? w.new : w.earlier,
          items: rows.filter(row => row.at > inbox!.seenAt === fresh),
        }))
      : [],
  );

  let request: AbortController | undefined;

  function cancelAppend() {
    if (!request) return;
    request.abort();
    request = undefined;
    status = "idle";
  }

  $effect(() => {
    void pageKey;
    return cancelAppend;
  });

  function move(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    const choices = screen.querySelectorAll<HTMLButtonElement>("[aria-pressed]");
    choices[(index + step + filters.length) % filters.length]?.focus();
  }

  async function choose(value: InboxFilter, retry = false) {
    if (busy || (!retry && filter === value)) return;
    cancelAppend();
    pending = value;
    try {
      if (retry) await onretry?.();
      else await onfilter?.(value);
    } finally {
      pending = undefined;
      await tick();
      giveFocus(screen?.querySelector<HTMLElement>('[aria-pressed="true"], [role=alert] button'));
    }
  }

  async function append() {
    if (!next || status === "loading") return;
    const initial = pageKey;
    const controller = new AbortController();
    request = controller;
    const { signal } = controller;
    status = "loading";
    try {
      const response = await timedFetch("/api/inbox?" + new URLSearchParams({ filter, cursor: next }), {
        signal,
        headers: { [AS_HEADER]: shownAccount() },
      }).then(checkAccount);
      if (!response.ok) throw new Error();
      const page: InboxPage = await response.json();
      if (signal.aborted || initial !== pageKey) return;
      if (busy) {
        status = "idle";
        return;
      }
      const start = rows.length;
      const keys = new Set(rows.map(row => row.key));
      rows = [...rows, ...page.rows.filter(row => !keys.has(row.key))];
      next = page.next;
      status = "idle";
      await tick();
      const first = screen?.querySelectorAll("li")[start];
      giveFocus(first?.querySelector("a") ?? first);
    } catch (error) {
      if (signal.aborted || initial !== pageKey) return;
      status = error instanceof Error && error.name === "AbortError" ? "idle" : "failed";
    } finally {
      if (request === controller) request = undefined;
    }
  }
</script>

<section bind:this={screen} data-inbox="" data-state={busy ? "loading" : view} aria-busy={busy}>
  <header class="heading">
    <IconButton icon="back" label={common.back} data-pad-back="" onclick={onback} />
    <h1>{w.title}</h1>
    <!-- What Ruken tells someone on their phone is their own, also while they use a studio. -->
    {#if view !== "signedout" && !page.data.using}
      <Button variant="quiet" onclick={onalerts}><Icon name="gear" size="small" />{w.alerts}</Button>
    {/if}
  </header>
  {#if view === "signedout"}
    <div class="out">
      <EmptyState icon="bell" title={w.signedOut} line={w.signInHint} />
      <Button wide onclick={() => location.assign("/sign-in?next=/inbox")}>{w.signIn}</Button>
      <Button wide variant="quiet" onclick={() => location.assign("/sign-up?next=/inbox")}>
        {page.data.beta?.join ?? w.makeAccount}
      </Button>
    </div>
  {:else}
    {#if busy || view === "ready" || view === "nomatch"}
      <div class="filters" role="group" aria-label={w.title}>
        {#each filters as value, i (value)}
          <Button
            variant="quiet"
            aria-pressed={(pending ?? filter) === value}
            data-pad-first={value === filter ? "" : undefined}
            state={busy ? "disabled" : "rest"}
            onkeydown={(event: KeyboardEvent) => move(event, i)}
            onclick={() => choose(value)}
          >
            {w[value]}
          </Button>
        {/each}
      </div>
    {/if}
    <span class="count" aria-live="polite">{busy ? "" : w.shown(rows.length)}</span>
    {#if busy}
      <div class="loading"><Skeleton count={6} /></div>
    {:else if view === "failed"}
      <FailedState title={w.failed} line={w.check} onretry={() => choose(filter, true)} />
    {:else if view === "empty"}
      <EmptyState icon="bell" title={w.empty} line={w.emptyHint} />
    {:else if view === "nomatch"}
      <EmptyState icon="bell" title={filter === "answers" ? w.noAnswers : w.noGames} />
    {:else if inbox}
      {#each groups as group (group.title)}
        {#if group.items.length}
          <section aria-labelledby="inbox-{group.fresh ? 'new' : 'earlier'}">
            <h2 id="inbox-{group.fresh ? 'new' : 'earlier'}">{group.title}</h2>
            <ul>
              {#each group.items as row (row.key)}
                <InboxRow
                  item={notice(row, inbox.asOf, w, own, ago)}
                  fresh={group.fresh}
                  follow={row.following == null ? undefined : follow?.(row)}
                />
              {/each}
            </ul>
          </section>
        {/if}
      {/each}
      {#if next}
        <Button
          variant="quiet"
          data-state={status}
          state={status === "loading" ? "busy" : "rest"}
          busyWord={w.loading}
          onclick={append}
        >
          {status === "failed" ? w.retry : w.more}
        </Button>
      {/if}
    {/if}
  {/if}
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    max-width: var(--talk-width);
    margin: auto;
    padding-block: var(--space-2) var(--space-6);
  }
  .heading,
  .filters {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: space-between;
  }
  .heading {
    position: sticky;
    top: 0;
    border-top: var(--window-top) solid transparent;
    z-index: var(--layer-top);
    background: var(--felt);
    padding-block: var(--space-2);
  }
  h1 {
    flex: 1;
    font: var(--weight-text) var(--title-lg) / var(--line-tight) var(--font-display);
    margin: 0;
  }
  .heading :global(.button),
  .filters :global(.button) {
    padding: 0 var(--space-4);
    border-radius: var(--radius-field);
    font-size: var(--text-md);
    gap: var(--space-2);
  }
  .filters {
    flex-wrap: wrap;
    justify-self: start;
    justify-content: start;
    gap: var(--space-1);
    padding: var(--space-1);
    background: var(--felt-raised);
    border-radius: var(--radius-button);
  }
  .filters :global(.button) {
    min-height: var(--target-small);
    border-radius: var(--radius-small);
  }
  .filters :global(.button[aria-pressed="true"]) {
    background: var(--chalk);
    color: var(--felt-deep);
  }
  .loading {
    padding: var(--space-2) var(--space-5);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  .count {
    position: absolute;
    clip-path: inset(50%);
  }
  section > section {
    gap: var(--space-3);
    width: 100%;
    margin: 0;
    padding: 0;
  }
  h2 {
    margin: 0;
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  section :global(.empty .mark) {
    background: var(--felt-raised);
    color: var(--pay-light);
  }
  section :global(button) {
    scroll-margin-block: var(--top-row-height) var(--space-3);
  }
  ul {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .out,
  section :global(.failed) {
    width: min(100%, var(--card-width-upright));
    margin: auto;
    padding: var(--space-5);
    display: grid;
    gap: var(--space-3);
    background: var(--felt-raised);
    border-radius: var(--radius-card);
  }
  .out :global(.empty),
  section :global(.failed) {
    text-align: left;
    justify-items: start;
  }
  .out :global(.empty) {
    padding: 0;
  }
  .out :global(.empty .mark) {
    display: none;
  }
  .out :global(.quiet) {
    background: var(--felt);
  }
  section :global(.failed .button) {
    width: 100%;
    background: var(--pay);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .heading {
      padding-left: calc(4 * var(--target) + 5 * var(--space-1) + var(--space-3));
    }
    .out {
      grid-template-columns: 1fr 1fr;
      max-width: var(--card-width-sideways);
    }
    .out :global(.empty) {
      grid-column: 1 / -1;
    }
  }
  @media (max-width: 25rem) {
    .heading:not(:lang(en)) h1 {
      font-size: var(--title-sm);
    }
    .heading:not(:lang(en)) :global(.button) {
      padding-inline: var(--space-2);
      font-size: var(--text-sm);
    }
    .filters :global(.button) {
      padding-inline: var(--space-3);
      font-size: var(--text-sm);
    }
  }
</style>
