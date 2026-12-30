<!-- Xbox Game Pass lists, arranged as staff.html #record: a search, a row of filters, and one card of lines. -->
<script lang="ts">
  import { onDestroy, tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import Note from "../../lib/ui/Note.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import SearchField from "../../lib/ui/SearchField.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import type { LoaderState } from "../../lib/machines/loader.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import { LONGEST_SEARCH, MOST_SAVED, told, type RecordView, type RoomLine } from "./record-lines.ts";
  import { saveFile } from "./save-file.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, timeOf } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Said = { saved: string } | { failed: string };
  let {
    view,
    sample,
    onback,
  }: {
    view: RecordView;
    onback?: () => void;
    sample?: { now?: LoaderState; search?: string; saving?: true; said?: Said };
  } = $props();
  const { locale } = getWords();
  const w = pickStaffWords(locale),
    r = w.record,
    everything = "everything";
  const filters = [
    [everything, r.filters.everything],
    ["presses", r.filters.presses],
    ["ai", r.filters.ai],
    ["look_ups", r.filters.looks],
    ["sign_ins", r.filters.signIns],
  ].map(([value, label]) => ({ value: value!, label: label! }));
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" });

  const opened = untrack(() => view),
    shown = untrack(() => sample);
  let lines = $state.raw(opened.lines),
    next = $state(opened.next),
    show = $state<string | null>(opened.show);
  // `asked` is the search the lines on the screen answer. `typed` can be ahead of it.
  let typed = $state(shown?.search ?? ""),
    asked = $state(shown?.search ?? "");
  let now = $state<LoaderState>(shown?.now ?? (opened.lines.length ? "ready" : "empty")),
    problem = $state(w.shell.connection);
  let saving = $state(!!shown?.saving),
    said = $state<Said | undefined>(shown?.said);
  const phase = $derived(
    said && "failed" in said
      ? "nogo"
      : now === "loadingMore"
        ? "more"
        : now === "moreFailed"
          ? "more-failed"
          : now === "end"
            ? "ready"
            : now,
  );
  const tooMany = $derived(lines.length > MOST_SAVED),
    uid = $props.id();
  const listed = $derived(lines.length > 0 && !["loading", "failed", "empty"].includes(now));
  const groups = $derived(
    [
      { title: r.today, lines: lines.filter(({ at }) => day.format(new Date(at)) >= view.today) },
      { title: r.earlier, lines: lines.filter(({ at }) => day.format(new Date(at)) < view.today), dated: true },
    ].filter(group => group.lines.length),
  );

  let turn = 0,
    wait: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => {
    turn++;
    clearTimeout(wait);
  });
  const request = ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch;

  let room: HTMLElement;
  /** When the control that had the focus is gone, the focus goes to `to`. Someone who has moved on is left where they are. */
  async function follow(held: Element | null, to: string) {
    await tick();
    if (held?.isConnected === false && document.activeElement === document.body)
      giveFocus(room.querySelector<HTMLElement>(to));
  }

  /** Reads the lines after `cursor`, or the first ones. An answer to an older ask is dropped. */
  async function read(cursor: string | null = null) {
    const mine = ++turn,
      held = document.activeElement;
    let first: string | undefined;
    clearTimeout(wait);
    now = cursor ? "loadingMore" : "loading";
    said = undefined;
    if (!cursor) asked = typed.trim();
    problem = w.shell.connection;
    // Try again goes as soon as it is pressed, and the button that says Loading comes in its place.
    if (cursor) void follow(held, ".more button");
    try {
      const query = new URLSearchParams({ ...(show && { show }), ...(cursor && { cursor }) });
      const response = await request("/api/staff/record?" + query, {
        headers: asked ? { "staff-search": encodeURIComponent(asked) } : {},
      });
      if (mine === turn && response.status === 429) problem = w.shell.limited;
      if (!response.ok) throw new Error(String(response.status));
      const page: { lines: RoomLine[]; next: string | null } = await response.json();
      if (mine !== turn) return;
      lines = cursor ? [...lines, ...page.lines] : page.lines;
      next = page.next;
      first = page.lines[0]?.id;
      now = !lines.length ? "empty" : cursor && !next ? "end" : "ready";
    } catch {
      if (mine === turn) now = cursor ? "moreFailed" : "failed";
    }
    if (mine !== turn) return;
    void follow(
      document.activeElement === document.body ? held : document.activeElement,
      now === "failed"
        ? ".failed button"
        : now === "moreFailed"
          ? ".more button"
          : now === "empty"
            ? ".status"
            : cursor
              ? `[data-line="${first}"]`
              : "h2",
    );
  }
  function search(value: string) {
    typed = value;
    clearTimeout(wait);
    if (value.trim() !== asked) wait = setTimeout(() => void read(), 400);
  }
  function filter(id: string) {
    show = id === everything ? null : id;
    void read();
  }

  async function save() {
    saving = true;
    said = undefined;
    try {
      const response = await send(
        "/api/staff/record",
        {
          method: "POST",
          body: { show, search: asked, first: lines[0]!.id, last: lines.at(-1)!.id, count: lines.length },
        },
        request,
      );
      if (response.ok) said = { saved: r.saved(await saveFile(response)) };
      else
        said = { failed: response.status === 409 || response.status === 429 ? (await response.json()).says : r.noFile };
    } catch {
      said = { failed: r.noFile };
    } finally {
      saving = false;
    }
  }

  function under(line: RoomLine, dated = false) {
    const { why, job, room, alone } = told(line, w);
    // The spaces hold, so neither a day nor a time breaks over two lines.
    const at = [dated && dayOf(line.at, locale), timeOf(line.at, locale)].map(
      part => part && part.replace(/ /g, "\u00a0"),
    );
    return [why && r.why(why), job, room, alone, ...at].filter(Boolean).join(" · ");
  }
</script>

<StaffPage {onback} headed title={r.title} room="record" back="/staff/desk" {phase}>
  <div class="room" bind:this={room}>
    <header>
      <h1 class="name">{r.title}</h1>
      <!-- Always here, so the filters under it never move while somebody taps them. -->
      <Button
        variant="quiet"
        busyWord={r.saving}
        onclick={save}
        aria-describedby={listed && tooMany ? uid : undefined}
        state={saving ? "busy" : !listed || tooMany || now === "loadingMore" ? "disabled" : "rest"}
      >
        <Icon name="dl" size="small" />{r.save}
      </Button>
      {#if listed && tooMany}<p class="soft" id={uid}>
          {(view.all ? r.most : r.mostOwn)(MOST_SAVED.toLocaleString(locale))}
        </p>{/if}
      <p class="soft">{view.all ? r.line : r.own}</p>
      <!-- Beside the button that tries again. -->
      {#if listed && said && "failed" in said}<p class="bad" role="alert">{said.failed}</p>{/if}
    </header>
    <form
      role="search"
      onsubmit={event => {
        event.preventDefault();
        void read();
      }}
    >
      <SearchField
        label={r.search}
        placeholder={view.all ? r.hint : r.ownHint}
        maxlength={LONGEST_SEARCH}
        value={typed}
        oninput={search}
        search={now === "loading" ? "looking" : "idle"}
      />
    </form>
    {#if view.all}<Chips label={r.title} chips={filters} value={[show ?? everything]} onpick={filter} />{/if}
    <div class="status" role="status" tabindex="-1">
      {#if now === "loading"}<span class="wait"><Spinner />{w.shell.loading}</span>
      {:else if now === "empty"}<Tile title={r.none}>
          <p class="soft">
            {asked ? (view.all ? r.noneLine : r.noneOwn) : show ? r.emptyShow : view.all ? r.empty : r.emptyOwn}
          </p>
        </Tile>{/if}
    </div>
    {#if now === "failed"}<FailedState title={w.shell.loadFailed} line={problem} onretry={() => read()} />
    {:else if listed}
      <section>
        {#each groups as group (group.title)}
          <h2 tabindex="-1">{group.title}</h2>
          <ul>
            {#each group.lines as line (line.id)}
              {@const { said: title, who } = told(line, w)}
              <li data-line={line.id} tabindex="-1">
                {#if line.actor === "person"}
                  <Row {title} line={under(line, group.dated)}>
                    {#snippet picture()}<span aria-hidden="true"><Face name={who} /></span>{/snippet}
                  </Row>
                {:else}<Row {title} line={under(line, group.dated)} icon="info" />{/if}
              </li>
            {/each}
          </ul>
        {/each}
        {#if next || now === "end"}
          <LoadMore
            {now}
            more={w.shell.more}
            failed={problem === w.shell.limited ? problem : w.shell.moreFailed}
            onmore={() => read(next)}
            onretry={() => read(next)}
          />
        {/if}
      </section>
      <Note>{tooMany ? r.who : r.who + " " + r.saveLine}</Note>
    {/if}
  </div>
  {#if said && "saved" in said}<Toast message={said.saved} stays={!!shown} ongone={() => (said = undefined)} />{/if}
</StaffPage>

<style>
  .room {
    display: contents;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-1);
  }
  .soft {
    color: var(--sage);
  }
  header > .soft {
    flex: 1 0 100%;
  }
  /* Room to spare beside the heading on a small phone, whatever the letters come to. */
  @media (max-width: 37.5rem) {
    header > :global(.button) {
      padding-inline: var(--space-4);
    }
  }
  .bad {
    flex: 1 0 100%;
    color: var(--wrong);
  }
  .status:empty {
    position: absolute;
  }
  .wait {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    color: var(--sage);
  }
  section {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
    padding: var(--space-5);
    border-radius: var(--radius-tile);
    background: var(--pg-card);
  }
  /* The card has the quiet button's own colour. */
  section :global(.more .quiet.button) {
    background: var(--felt);
  }
  h2 {
    margin: 0;
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  @media (max-width: 30rem) {
    section {
      padding: var(--space-4);
    }
  }
</style>
