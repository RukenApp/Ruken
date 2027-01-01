<!-- Linktree settings list with Xbox Game Pass cards, studio.html#history, with .seep and .undoq as cards -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import Face from "../../../lib/ui/Face.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import LoadMore from "../../../lib/ui/LoadMore.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHistoryWords } from "../../../lib/words/history/index.ts";
  import { pickMakerWords } from "../../../lib/words/maker/index.ts";
  import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
  import type { HistoryList, HistoryRow } from "../../games/games.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import { post } from "../answers.ts";
  import { changeOf, inOrder, joinedTitle, lineOf, roomOf, seenOf, titleOf, whenOf } from "./told.ts";
  import "../studio.css";
  import { timedFetch } from "../../../lib/machines/budget.ts";

  let {
    name,
    team,
    list,
    as,
    now,
    sample = {},
  }: {
    /** Whose history it is. */ name: string;
    /** A studio's, whose team reads it. */ team: boolean;
    list: HistoryList;
    /** The studio, or `me`. */ as: string;
    /** When the page was made, for how long ago a change was. */ now: number;
    /** For the catalogue: the line whose card is open, and what went wrong. */ sample?: {
      see?: number;
      undo?: number;
      problem?: string;
      more?: "loadingMore" | "moreFailed";
      undone?: string;
    };
  } = $props();
  const words = getWords(),
    w = pickHistoryWords(words.locale),
    maker = pickMakerWords(words.locale),
    roles = pickStudiosWords(words.locale).role,
    p = w.page,
    u = w.undo;
  let held = $state.raw(untrack(() => list)),
    loading = $state<"ready" | "loadingMore" | "moreFailed">(untrack(() => sample.more ?? "ready"));
  let one = $state.raw<HistoryRow | undefined>(
    untrack(() => list.rows.find(({ id }) => id === (sample.see ?? sample.undo))),
  );
  let seeing = $state(untrack(() => sample.see !== undefined)),
    asking = $state(untrack(() => sample.undo !== undefined));
  let busy = $state(false),
    problem = $state(untrack(() => sample.problem ?? "")),
    told = $state(untrack(() => sample.undone ?? "")),
    heading = $state<HTMLElement>();
  /** Every line by when it was, with who joined the team between them. */
  const lines = $derived(inOrder(held));
  const seen = $derived(one ? seenOf(one.undid ?? one, w, words, maker) : []);
  const address = $derived("/api/make/history?as=" + as);

  const dated = (list: HistoryList): HistoryList => ({
    ...list,
    rows: list.rows.map(row => ({ ...row, at: new Date(row.at) })),
    joined: list.joined.map(one => ({ ...one, at: new Date(one.at) })),
  });
  async function more() {
    if (loading === "loadingMore" || held.more === null) return;
    loading = "loadingMore";
    try {
      const response = await timedFetch(address + "&before=" + held.more);
      if (!response.ok) throw new Error();
      const next = dated(await response.json());
      held = { more: next.more, rows: [...held.rows, ...next.rows], joined: [...held.joined, ...next.joined] };
      loading = "ready";
    } catch {
      loading = "moreFailed";
    }
  }
  async function undo(row: HistoryRow) {
    if (busy) return;
    busy = true;
    problem = "";
    try {
      const said = await post<{ atOnce: boolean; list: HistoryList }>(address, { undo: row.id }, u.failed);
      held = dated(said.list);
      asking = false;
      told = said.atOnce || row.undo !== "check" ? u.done : u.waits;
    } catch (error) {
      problem = error instanceof Error ? error.message : u.failed;
    }
    busy = false;
    await giveLostFocus(() => heading);
  }
  function see(row: HistoryRow) {
    one = row;
    seeing = true;
  }
  function ask(row: HistoryRow) {
    one = row;
    problem = told = "";
    asking = true;
  }
</script>

{#snippet part(
  label: string,
  note: string | null,
  says: string | null,
  old: boolean,
  look?: { colours: string[]; font: string },
)}
  <div class="part">
    <span class="hint">{label}{note ? " · " + note : ""}</span>
    {#if look}<span class="look">
        {#if look.colours.length}<span class="swatch">
            {#each look.colours as colour, i (i)}<i style:background={colour}></i>{/each}
          </span>{/if}{look.font}
      </span>
    {:else}<b class:old>{says || w.seen.empty}</b>{/if}
  </div>
{/snippet}

<RoomTop href="/make/studio" label={name} />
<section class="studio rk-solid" id="history" data-state={busy ? "undoing" : lines.length ? "ready" : "empty"}>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{p.title}</h1>
    <p class="hint">{team ? p.lede : p.ledeOwn} {p.kept}</p>
  </div>
  {#if lines.length}
    <ul class="panel">
      {#each lines as { key, row, joined } (key)}
        {#if row}
          {@const title = titleOf(row, w)}{@const room = roomOf(row)}{@const shows =
            seenOf(row.undid ?? row, w, words, maker).length > 0}
          <li data-line={row.id} data-state={row.undone ? "undone" : (row.undo ?? "rest")}>
            {#if row.helper}<span class="mark"><Icon name="code" size="small" /></span>{:else}<Face
                name={row.by?.name ?? w.who.left}
                src={row.by?.photo ?? undefined}
              />{/if}
            <span class="group">
              <b>{title}</b><span class="hint">{lineOf(row, now, w, words.locale)}</span>{#if row.undone}<span
                  class="undone"
                >
                  {p.undone}
                </span>{/if}
            </span>
            <span class="does">
              {#if shows}<Button variant="quiet" aria-label={p.seeOf(title)} onclick={() => see(row)}>{p.see}</Button>
              {:else if room}<a class="go" href={resolve(room as PathnameWithSearchOrHash)} aria-label={p.seeOf(title)}>
                  {p.see}
                </a>{/if}
              {#if row.undo}<Button variant="quiet" aria-label={p.undoOf(title)} onclick={() => ask(row)}>
                  {p.undo}
                </Button>{/if}
            </span>
          </li>
        {:else if joined}
          <li data-joined>
            <Face name={joined.by.name} src={joined.by.photo ?? undefined} /><span class="group">
              <b>{joinedTitle(joined, w)}</b><span class="hint">{roles[joined.role]} · {w.line.team}</span>
            </span>
          </li>
        {/if}
      {/each}
    </ul>
    {#if held.more !== null}<LoadMore
        now={loading}
        more={p.more}
        failed={p.moreFailed}
        onmore={more}
        onretry={more}
      />{/if}
  {:else}<EmptyState icon="clock" title={p.empty} line={team ? p.emptyLine : p.emptyOwn} />{/if}
</section>

<Card bind:open={seeing} title={one ? w.seen.title(changeOf(one.undid ?? one, w)) : ""}>
  {#if one}
    {#each seen as { label, before, after, looks } (label)}
      {#if before !== null}{@render part(label, w.seen.before, before, true, looks?.before)}{/if}
      {@render part(label, before === null ? null : w.seen.after, after ?? w.seen.gone, false, looks?.after)}
    {/each}
    <p class="hint">{whenOf(one, w, words.locale)}</p>
  {/if}
  {#snippet actions()}<Button wide onclick={() => (seeing = false)}>{w.seen.done}</Button>{/snippet}
</Card>
<ConfirmCard
  bind:open={asking}
  question={one ? u.ask(changeOf(one, w)) : ""}
  line={!one?.undo ? "" : one.undo === "now" ? (team ? u.now : u.nowOwn) : one.undo === "unsent" ? u.unsent : u.check}
  yes={problem ? words.common.tryAgain : u.yes}
  keep={u.keep}
  state={busy ? "busy" : "rest"}
  busyWord={u.busy}
  error={problem}
  onyes={() => one && undo(one)}
/>
{#if told}{#key told}<Toast message={told} stays={!!sample.undone} ongone={() => (told = "")} />{/key}{/if}

<style>
  ul {
    display: grid;
    margin: 0;
    padding-block: var(--space-2);
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding-block: var(--space-3);
    overflow-wrap: anywhere;
  }
  li + li {
    border-top: var(--thin-line) solid var(--wash);
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--face);
    height: var(--face);
    border-radius: var(--radius-box);
    background: var(--felt);
    color: var(--pay-light);
  }
  .does {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    grid-column: 2;
  }
  .does:empty {
    display: none;
  }
  .does :global(.button.quiet) {
    background: var(--felt);
  }
  .go {
    display: inline-flex;
    align-items: center;
    min-height: var(--target);
    padding-inline: var(--space-6);
    border-radius: var(--radius-button);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg) / 1 var(--font-text);
    text-decoration: none;
  }
  .undone {
    justify-self: start;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--felt);
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .part {
    display: grid;
    gap: var(--space-1);
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .hint {
    color: var(--sage);
  }
  .old {
    color: var(--sage);
    font-weight: var(--weight-text);
  }
  .look {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    font-weight: var(--weight-strong);
  }
  .swatch {
    display: flex;
    overflow: hidden;
    border-radius: var(--radius-box);
  }
  .swatch i {
    width: var(--target-small);
    height: var(--target-small);
  }
  @media (min-width: 37.5625rem) {
    li {
      grid-template-columns: auto minmax(0, 1fr) auto;
    }
    .does {
      grid-column: 3;
      justify-content: flex-end;
    }
  }
</style>
