<!-- Reports: everything members reported, for a person to decide (staff.html #reports). Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import { sortedBy } from "./finding.ts";
  import LookAgainRow from "./LookAgainRow.svelte";
  import PickBox from "./PickBox.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import type { LooksWaiting } from "./rooms/appeals.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { age, choicesOf, dayOf, pageDownReasons, timeOf, visit, type ReportQueue, type ReportRow } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Go = "take" | "leave" | "down";
  type Result = "done" | "gone" | "changed" | "limited" | "failed";
  type Show = "everything" | "yours";
  let {
    view,
    again,
    onback,
    sample,
  }: {
    view: ReportQueue;
    /** The asks to look again that wait. */ again?: LooksWaiting;
    onback?: () => void;
    sample?: { show?: Show; picked?: number; ask?: "leave" | "down"; results?: Result[]; said?: string };
  } = $props();
  const uid = $props.id();
  const { locale } = getWords();
  const staff = pickStaffWords(locale),
    { queue: w, shell } = staff,
    help = pickGetHelpWords(locale).report.reasons,
    { off } = pickSellingWords(locale);
  const creator = pickCreatorDeskWords(locale);
  const notes = { done: "", gone: staff.held.gone, changed: w.again, limited: shell.limited, failed: staff.failed };
  const isHelp = (kind: ReportRow["kind"]) => kind === "maker" || kind === "player";
  const keyOf = ({ kind, id }: Pick<ReportRow, "kind" | "id">) => kind + "/" + id;

  const start = untrack(() => ({ view, sample }));
  let rows = $state(start.view.rows),
    show = $state<string>(start.sample?.show ?? "everything");
  const cases = $derived(show === "everything" ? (view.creators ?? []) : []);
  let picked = $state(
    start.view.rows
      .filter(({ own }) => !own)
      .slice(0, start.sample?.picked ?? 0)
      .map(keyOf),
  );
  let results = $state<Record<string, Result>>(
    Object.fromEntries((start.sample?.results ?? []).map((result, i) => [keyOf(start.view.rows[i]!), result])),
  );
  let ask = $state<"leave" | "down" | undefined>(start.sample?.ask),
    going = $state<Go | undefined>();
  let toast = $state.raw<{ message: string; kind: "plain" | "note" | "failed"; retry?: () => void } | undefined>(
    start.sample?.said
      ? { message: start.sample.said, kind: start.sample.results?.includes("failed") ? "failed" : "plain" }
      : undefined,
  );
  let list: HTMLElement | undefined = $state(),
    barHeight = $state(0);
  let opener: HTMLElement | null = null;

  const shown = $derived(show === "yours" ? rows.filter(({ taken }) => taken?.you) : rows);
  const chosen = $derived(rows.filter(row => picked.includes(keyOf(row))));
  const games = $derived(chosen.some(({ kind }) => kind === "game"));
  /** What went wrong the last time. It waits in the row at the foot until something is picked, over no row of the list. */
  const failed = $derived(!chosen.length && toast?.kind === "failed" ? toast : undefined);
  const reasons = $derived(sharedReasons(chosen));
  const leaveWord = $derived(chosen.length === 1 ? staff.leave : w.leaveAll),
    downWord = $derived(chosen.length === 1 ? staff.down : w.downAll);
  const barState = (go?: Go) => (!going ? "rest" : going === go ? "busy" : "disabled");

  // The row of buttons comes up over the list, so a pick box that had the focus there moves clear of it.
  $effect(() => {
    const focused = document.activeElement;
    if (barHeight && focused !== list && list?.contains(focused)) focused?.scrollIntoView({ block: "nearest" });
  });

  /** The reasons that say the same for every one of these. Each kind keeps a list of its own, and a game's is typed. */
  function sharedReasons(about: ReportRow[]) {
    const lists = about.map(({ kind }) =>
      choicesOf(kind === "page" ? pageDownReasons(locale) : isHelp(kind) ? help : staff.reasons),
    );
    return (lists[0] ?? []).filter(({ value, title }) =>
      lists.every(list => list.some(reason => reason.value === value && reason.title === title)),
    );
  }
  const title = ({ title }: ReportRow) => (typeof title === "string" ? title : staff.stars(title.stars));
  function about(row: ReportRow) {
    const { taken } = row;
    return [
      w.kinds[row.kind],
      row.about,
      staff.count(row.count),
      w.waiting(age(row.since, view.now, locale)),
      row.own && w.own,
      taken && (taken.you ? w.taken : w.looking(taken.name ?? shell.left)),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const address = ({ kind, id }: ReportRow) =>
    "/staff/reports/" +
    (kind === "game" ? id : kind === "page" ? "page/" + id : isHelp(kind) ? "help/" + id : "post/" + kind + "/" + id);

  async function post(row: ReportRow, go: Go, reason: string): Promise<Result> {
    const { kind, id, version } = row,
      down = go === "down",
      leave = down ? "take-down" : "leave-up";
    const [path, body] =
      go === "take"
        ? ["reports", { kind, id }]
        : kind === "game"
          ? ["reports/" + id, { do: leave, version }]
          : kind === "page"
            ? ["reports/page/" + id, { do: leave, version, ...(down && { reason }) }]
            : isHelp(kind)
              ? ["help/" + id, { decision: down ? "take_down" : "leave", ...(down && { reason }) }]
              : ["posts/" + kind + "/" + id, { action: leave, reason: down ? reason : null, version }];
    try {
      const { status } = await send(
        "/api/staff/" + path,
        { method: "POST", id: crypto.randomUUID(), body },
        timedFetch,
      );
      return ({ 200: "done", 404: "gone", 409: "changed", 429: "limited" } as const)[status] ?? "failed";
    } catch {
      return "failed";
    }
  }

  /** WebKit gives a clicked button no focus, so the one pressed is remembered and not the one focused. */
  const press = (event: MouseEvent) => {
    opener = event.currentTarget as HTMLElement;
  };
  /** Back to the last one picked, near where the person was. */
  function clear() {
    const last = picked.at(-1);
    picked = [];
    toast = undefined;
    list?.querySelector<HTMLElement>(`[data-report-row="${last}"] button`)?.focus();
  }
  /** What failed says so on its own row, so the message goes once something else is being done. */
  function pick(key: string) {
    picked = picked.includes(key) ? picked.filter(other => other !== key) : [...picked, key];
    if (toast?.kind === "failed") toast = undefined;
  }
  async function close() {
    ask = undefined;
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(opener);
  }

  /** Sends one press for each, a few at a time. Each has its own line in the record, and one that fails stops no other. */
  async function run(go: Go, about: ReportRow[], reason = "") {
    if (going) return;
    const place = shown.findIndex(row => row === about[0]);
    ask = undefined;
    // Trying again keeps the message, with its button busy.
    if (!failed) toast = undefined;
    going = go;
    const said: Result[] = [];
    for (let i = 0; i < about.length; i += 4)
      said.push(...(await Promise.all(about.slice(i, i + 4).map(row => post(row, go, reason)))));
    const how = (...of: Result[]) => about.filter((_, i) => of.includes(said[i]!)),
      done = how("done").map(keyOf);
    about.forEach((row, i) => {
      results[keyOf(row)] = said[i]!;
    });
    if (go === "take")
      for (const row of rows) {
        if (done.includes(keyOf(row))) row.taken = { you: true };
      }
    else rows = rows.filter(row => !done.includes(keyOf(row)));
    picked = [];
    going = undefined;
    const unsure = how("failed").length,
      not = how("gone", "changed", "limited").length,
      again = how("failed", "limited");
    const all = go === "take" ? w.allTaken : go === "leave" ? w.allLeft : w.allDown;
    const message = [done.length && all(done.length), unsure && staff.held.unsure(unsure), not && w.someFailed(not)]
      .filter(Boolean)
      .join(" ");
    toast = again.length
      ? { message, kind: "failed", retry: () => run(go, again, reason) }
      : { message, kind: not ? "note" : "plain" };
    await tick();
    // The row of buttons is gone, and the focus with it. Someone who went on to something else meanwhile stays there. The
    // list itself is nowhere: WebKit puts the focus there when a button in it is clicked.
    const at = document.activeElement;
    if (at && at !== document.body && at !== list) return;
    const left = [...(list?.querySelectorAll<HTMLElement>("[data-report-row]") ?? [])];
    const button = (left[place] ?? left.at(-1))?.querySelector<HTMLElement>("button");
    giveFocus(button ?? list);
    // Two frames on, the row of buttons and the message have their places. WebKit's own scroll comes too soon for them, and
    // left the button half hidden.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (button && document.activeElement === button) button.scrollIntoView({ block: "nearest" });
      }),
    );
  }
</script>

<StaffPage
  {onback}
  title={staff.reports}
  room="reports"
  back="/staff/desk"
  phase={shown.length || cases.length ? "ready" : "empty"}
  blocked={!!ask}
>
  {#if again?.n}<LookAgainRow {...again} />{/if}
  {#if view.stores.length}
    <div class="stores" data-stores-off>
      {#each view.stores as { slug, name, by, at } (slug)}
        <Row
          icon="bag"
          title={name}
          line={off.by(by ?? shell.left, `${dayOf(at, locale)}, ${timeOf(at, locale)}`)}
          href={"/staff/reports/" + slug}
        />
      {/each}
    </div>
  {/if}
  <Chips
    label={staff.reports}
    chips={[
      { value: "everything", label: w.everything },
      { value: "yours", label: w.yours },
    ]}
    bind:value={
      () => [show],
      ([value]) => {
        if (value) show = value;
      }
    }
    onpick={() => {
      picked = [];
    }}
  />
  {#each cases as row (row.id)}
    <Row
      icon="flag"
      title={creator.report.title[row.kind](row.game)}
      line={row.harm ? creator.report.reasons.child : row.count ? staff.count(row.count) : creator.streams.on}
      href={"/staff/reports/clip/" + row.id}
    />
  {/each}
  {#if shown.length}<p>{w[sortedBy(shown)]}</p>{/if}
  <div
    class="list"
    tabindex="-1"
    data-view={show}
    bind:this={list}
    style:--bar-height={chosen.length || failed ? `${barHeight / 16}rem` : undefined}
  >
    {#each shown as row (keyOf(row))}
      {@const key = keyOf(row)}
      {@const on = picked.includes(key)}
      {@const result = results[key]}
      <article data-report-row={key} data-state={result ?? "rest"} data-seen={row.seen} data-urgent={row.urgent}>
        {#if !row.own && result !== "gone" && result !== "changed"}
          <PickBox {on} about={uid + key} disabled={!!going} onclick={() => pick(key)} />
        {/if}
        <div id={uid + key}>
          <Row title={title(row)} onclick={() => visit(address(row))}>
            {#snippet line()}{#if row.urgent || row.seen}<b>
                  {row.urgent ? w.urgent : w.states[row.seen!]}
                </b>{/if}{(row.urgent || row.seen ? " · " : "") + about(row)}{/snippet}
          </Row>
          {#if result && notes[result]}<p role="alert">{notes[result]}</p>{/if}
        </div>
      </article>
    {:else}
      {#if show === "yours"}<EmptyState icon="check" title={w.noneYours} line={w.noneYoursLine} />
      {:else if !cases.length}<EmptyState icon="check" title={w.done} line={w.noReports} />{/if}
    {/each}
  </div>
  {#if failed}
    <div class="bar" bind:offsetHeight={barHeight}>
      <p role="status">{failed.message}</p>
      <Button variant="quiet" state={going ? "busy" : "rest"} busyWord={shell.saving} onclick={failed.retry}>
        {shell.retry}
      </Button>
    </div>
  {:else if chosen.length}
    <div class="bar" bind:offsetHeight={barHeight}>
      <div class="picked">
        <b role="status">{w.picked(chosen.length)}</b>
        <Button variant="plain" state={barState()} onclick={clear}>{shell.clear}</Button>
        <Button
          variant="quiet"
          state={barState("take")}
          busyWord={shell.saving}
          onclick={event => {
            press(event);
            run("take", chosen);
          }}
        >
          {chosen.length === 1 ? w.takeOne : w.take}
        </Button>
      </div>
      <Button
        state={barState("leave")}
        busyWord={shell.saving}
        onclick={event => {
          press(event);
          ask = "leave";
        }}
      >
        {leaveWord}
      </Button>
      {#if games}<small>{w.gameAlone}</small>
      {:else}<Button
          variant="quiet"
          state={barState("down")}
          busyWord={shell.saving}
          onclick={event => {
            press(event);
            ask = "down";
          }}
        >
          {downWord}
        </Button>{/if}
    </div>
  {/if}
</StaffPage>
{#if ask}
  {@const go = ask}
  <ReasonCard
    title={go === "leave" ? shell.sure : staff.reason}
    onclose={close}
    onpick={reason => run(go, chosen, reason)}
    lines={[
      w.picked(chosen.length),
      ...(go === "down" && chosen.some(({ kind }) => kind === "page") ? [w.ownersSee] : []),
      ...(go === "down" && chosen.some(({ kind }) => kind === "player") ? [staff.messageCase.downLine] : []),
      w.eachLine,
    ]}
    go={go === "leave" ? leaveWord : downWord}
    reasons={go === "down" ? reasons : undefined}
  />
{/if}
{#key toast}{#if toast && toast.kind !== "failed"}<Toast
      message={toast.message}
      kind={toast.kind}
      place={chosen.length ? "top" : "bottom"}
      stays={!!start.sample?.said}
    />{/if}{/key}

<style>
  .stores {
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    padding-inline: var(--space-2);
  }
  .stores :global(.row:first-child) {
    border-top: 0;
  }
  .list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    outline: none;
  }
  /* A control that takes the focus stays clear of the top row and of the row of buttons under it. */
  .list :global(button) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) calc(var(--bar-height, 0rem) + var(--space-2));
  }
  /* Room to scroll the last rows out from under a message at the foot, while it shows, and what takes the focus with them. */
  :global(body:has(.toast:not(.top))) .list :global(button) {
    scroll-margin-bottom: calc(var(--toast-bottom) + 2 * var(--target));
  }
  :global(body:has(.toast:not(.top))) .list {
    padding-bottom: calc(var(--toast-bottom) + 2 * var(--target));
  }
  article {
    display: flex;
    align-items: center;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  article > div {
    flex: 1;
    min-width: 0;
  }
  article :global(.row) {
    border-top: 0;
  }
  article b {
    color: var(--chalk);
    font-weight: var(--weight-strong);
  }
  article p {
    padding: 0 var(--space-2) var(--space-3);
  }
  .bar {
    position: sticky;
    bottom: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) 0;
    background: var(--felt);
  }
  .picked {
    display: flex;
    flex: 1 0 auto;
    align-items: center;
    gap: var(--space-2);
  }
  .bar p {
    flex: 1;
    min-width: 0;
    color: var(--wrong);
  }
  .bar b {
    flex: 1 0 auto;
    font-weight: var(--weight-strong);
  }
  .bar small {
    flex: 1 1 10rem;
  }
  .bar :global(button) {
    flex: none;
    padding-inline: var(--space-3);
    font-size: var(--text-md);
    line-height: var(--line-tight);
  }
  /* On a short sideways phone it is one row, so the list keeps most of the height. */
  /* There a message sits at the foot too, or no whole row fits between it and the top row. No menu bar needs the room. */
  @media (max-height: 25rem) and (min-width: 37.501rem) {
    :global(body:has([data-staff-room="reports"])) {
      --toast-bottom: var(--space-3);
    }
    .bar {
      flex-wrap: nowrap;
      padding: var(--space-2) 0;
    }
  }
  @media (max-width: 37.5rem) {
    .bar {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .bar :global(button) {
      padding-inline: var(--space-2);
    }
    .bar p,
    .bar small,
    .picked,
    .bar:is(:has(> p), :has(> small)) > :global(button) {
      grid-column: 1 / -1;
    }
  }
</style>
