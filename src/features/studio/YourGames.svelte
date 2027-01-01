<!-- Xbox Game Pass library and Linktree page setup, studio.html#games -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { counterOf } from "../games/games.browser.ts";
  import { kept } from "../profiles/profiles.browser.ts";
  import type { TeamRole } from "../accounts/accounts.browser.ts";
  import { pickHistoryWords } from "../../lib/words/history/index.ts";
  import { pickStudiosWords } from "../../lib/words/studios/index.ts";
  import Face from "../../lib/ui/Face.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import { pickMovesWords } from "../../lib/words/moves/index.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import type { GameRow } from "./answers.ts";
  import { askPath, askTitle, type AskRow } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { together } from "../../lib/words/together.ts";

  let {
    visit = (path: string) => location.assign(path),
    rows,
    handle,
    name,
    pageDone = false,
    agreed = false,
    saved = false,
    first = false,
    acceptance,
    problem,
    studio = null,
    asks = [],
    sent = false,
    rooms = false,
    moves = false,
    moved = false,
  }: {
    visit?: (path: string) => void;
    /** What waits for an Owner here, or came back to whoever asked. */ asks?: AskRow[];
    /** Something was just sent for a check. */ sent?: boolean;
    /** The studio has its own page, with its keys and history. */ rooms?: boolean;
    /** They can move a game of their own into a studio. */ moves?: boolean;
    /** One was just moved here. */ moved?: boolean;
    rows: GameRow[];
    handle: string | null;
    name: string;
    pageDone?: boolean;
    agreed?: boolean;
    saved?: boolean;
    first?: boolean;
    acceptance?: string;
    problem?: string;
    /** The studio they work in, and what they are there. Its id is null in their own. None while nobody can have a team. */
    studio?: { id: string | null; role: TeamRole | null } | null;
  } = $props();
  const { locale, common } = getWords();
  const { studio: w } = pickMakerWords(locale);
  const s = pickStudiosWords(locale),
    m = pickMovesWords(locale),
    { rooms: r } = pickHistoryWords(locale);
  /** They only see numbers here, so nothing leads to what they can't open. */
  const looks = $derived(studio?.role === "numbers"),
    edits = $derived(studio?.role === "edit"),
    adds = $derived(!looks && !edits),
    c = pickChangesWords(locale);
  const date = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "America/Chicago" });
  const pills = {
    draft: "notFinished",
    off: "retired",
    refused: "retired",
    live: "live",
    held: "held",
    waiting: "waiting",
    sentBack: "sentBack",
  } as const;
  const number = new Intl.NumberFormat(locale);
  /** The one line of news under a game. Only an Owner hears in the inbox how a check went. */
  function newsOf({ mark, next, soon, people, waited, fixes }: GameRow) {
    if (next) return w.resume(counterOf(next).n);
    if (mark === "live" && people !== undefined && !(soon && hides("early"))) {
      if (people === null) return soon ? w.news.wishedFew : w.news.playedFew;
      return (soon ? w.news.wished : w.news.played)(number.format(people), people);
    }
    if ((mark === "waiting" || mark === "held") && waited !== undefined)
      return together(common.sentence(w.news.sent(w.news.ago(waited))), adds && w.news.told);
    if (mark === "sentBack" && fixes) return w.news.fixes(fixes);
    return mark === "off" ? w.news.off : "";
  }
  const add = () => visit("/make/new");
  function resume(row: GameRow) {
    if (looks) return "";
    if (row.next) return edits && row.next === "files" ? "" : "/" + row.next;
    if (edits) return "";
    if (row.mark === "draft" && !agreed) return "/agreement";
    return row.mark === "draft" ? "/check" : "";
  }
</script>

{#snippet working()}
  {#if studio || rooms}
    <div class="panel stack" data-working>
      {#if rooms}<Row
          href={resolve(kept("/make/studio") as PathnameWithSearchOrHash)}
          title={studio?.id ? name : r.tile}
          line={studio?.id && studio.role
            ? s.role[studio.role] + " · " + (studio.role === "owner" ? r.tileOwner : r.tileLine)
            : r.tileOwn}
          icon="you"
        />
      {:else if studio?.id && studio.role}<Row
          href={resolve("/studio/team/[studio=id]", { studio: studio.id })}
          title={name}
          line={s.tile.team(s.role[studio.role])}
          icon="you"
        />{/if}
      {#if studio}<Row
          href={resolve("/studio/switch")}
          title={studio.id ? s.tile.switch : name}
          line={studio.id ? undefined : s.tile.own}
          icon="games"
        />{/if}
      {#if moves}<Row
          href={resolve(studio?.id ? `/studio/move?to=${studio.id}` : "/studio/move")}
          title={studio?.id ? m.bring : m.row}
          icon="repost"
        />{/if}
    </div>
    {#if looks}<p>{rows.length ? s.numbersOnly : s.noGames}</p>{:else if edits}<p class="hint">{c.yourGames}</p>{/if}
    {#if asks.length}
      <div class="panel stack" data-asks>
        {#each asks as ask (ask.id)}
          {#snippet picture()}<Face
              name={(ask.back ? ask.back.by : ask.by) ?? ""}
              src={ask.photo ?? undefined}
              size="small"
            />{/snippet}
          <Row
            {picture}
            title={askTitle(ask, c)}
            line={ask.back ? ask.back.words : c.needs}
            value={c.look}
            href={resolve(askPath(ask) as PathnameWithSearchOrHash)}
          />
        {/each}
      </div>
    {/if}
  {/if}
{/snippet}

{#if first && handle}
  <RoomTop href="/studio" label={w.add} say={w.back + " · " + w.add} />
  <form
    class="studio question rk-solid"
    id="q-maker"
    method="post"
    action={"?maker&as=" + (studio?.id ?? "me")}
    data-state={problem ? "failed" : "ready"}
  >
    <h1>{w.first}</h1>
    <TextField label={w.called} name="name" value={name} hint={w.own} />
    <div class="split">{w.address(handle)} <a href={resolve(kept("/make/page/address"))}>{w.change}</a></div>
    {#if problem}<FieldError text={problem} />{/if}
    <div class="split"><a href={resolve("/make")}>{w.back}</a><Button type="submit">{w.next}</Button></div>
  </form>
{:else}
  <RoomTop href="/studio" label={w.title} />
  <section
    class="studio rk-solid"
    id={rows.length ? "games" : "gamesempty"}
    data-state={rows.length ? "ready" : "empty"}
  >
    {#if saved || sent || moved}<p role="status">{moved ? m.moved : sent ? c.sent : w.saved}</p>{/if}
    <div class="split">
      <div class="group">
        <p class="hint">{acceptance ?? w.check}</p>
        <h1>{w.games}</h1>
      </div>
      {#if rows.length && adds}<Button onclick={add}>{w.add}</Button>{/if}
    </div>
    {@render working()}
    {#if rows.length}
      <div class="stack">
        {#each rows as row (row.slug)}
          {@const word =
            row.update && row.mark === "sentBack"
              ? w.returned
              : row.mark === "live" && row.soon
                ? w.soon(date.format(row.soon))
                : w.state[row.mark]}
          {@const line = newsOf(row)}
          <a class="panel game" data-state={row.mark} href={resolve("/make/" + row.slug + resume(row))}>
            <span class="picture">
              {#if row.poster}<img src={row.poster} alt="" loading="lazy" />{:else}<Icon name="games" />{/if}
            </span>
            <b>{row.name}</b>
            <span class="mark"><StatePill kind={pills[row.mark]} {word} /></span>
            {#if line}<span class="hint">{line}</span>{/if}
            <span class="go"><Icon name="next" size="small" /></span>
          </a>
        {/each}
      </div>
    {:else if adds}
      <p>{w.optional}</p>
      {#each w.steps as step, i (step)}
        {@const done = i === 0 ? !!handle : i === 1 && pageDone}
        <div class="panel group" data-state={done ? "done" : "open"}>
          <div class="split">
            <h2>{i + 1}. {step}</h2>
            {#if done}<span class="done"><Icon name="check" size="small" />{w.done}</span>{/if}
          </div>
          {#if i === 0}
            <div class="split">
              {#if handle}<a href={resolve("/make?maker")}>{w.address(handle)}</a>{/if}
              <a href={resolve(kept("/make/page/address"))}>{w.change}</a>
            </div>
          {:else if i === 1}
            <a href={resolve(kept("/make/page"))}>
              {pageDone ? name : hides("pictures") && !studio?.id ? w.pageLine : w.page}
            </a>
          {:else}
            <Button wide onclick={add}>{w.add}</Button>
          {/if}
        </div>
      {/each}
    {/if}
  </section>
{/if}

<style>
  @media (min-width: 60rem) {
    #gamesempty {
      width: min(100%, var(--page-width));
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    #gamesempty > :not(.panel) {
      grid-column: 1 / -1;
    }
    #gamesempty .panel {
      grid-template-rows: auto 1fr;
    }
    #gamesempty .panel > :last-child {
      align-self: end;
    }
  }
  [data-working],
  [data-asks] {
    gap: var(--space-2);
  }
  :is([data-working], [data-asks]) > :global(.row) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-2) var(--space-3);
  }
  [data-asks] > :global(.row) {
    grid-template-columns: auto minmax(0, 1fr) auto auto;
  }
  [data-asks] :global(.value) {
    color: var(--pay-light);
    font-weight: var(--weight-strong);
  }
  @media (max-width: 37.5rem) {
    [data-asks] > :global(.row) {
      grid-template-columns: auto minmax(0, 1fr) auto;
    }
    [data-asks] :global(.value) {
      grid-area: 2 / 2;
    }
    [data-asks] :global(.arrow) {
      grid-area: 1 / 3;
    }
  }
  .studio a.game {
    display: grid;
    grid-template-columns: 8.25rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    padding: var(--space-3);
    color: var(--chalk);
    text-decoration: none;
  }
  .studio a.game:hover {
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
  }
  .picture {
    grid-row: 1 / span 3;
    display: grid;
    place-items: center;
    overflow: hidden;
    aspect-ratio: 16 / 10;
    border-radius: var(--radius-box);
    background: var(--felt);
    color: var(--sage);
  }
  .picture img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .game b {
    grid-column: 2;
    font: var(--weight-text) var(--text-xl) / var(--line-tight) var(--font-display);
  }
  .game :is(.mark, .hint) {
    grid-column: 2;
  }
  .game .mark {
    justify-self: start;
  }
  .go {
    grid-area: 1 / 3 / span 3;
    color: var(--sage);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .studio a.game {
      grid-template-columns: 5.75rem minmax(0, 1fr) auto;
      column-gap: var(--space-3);
    }
    .picture {
      grid-row: 1 / span 2;
      align-self: start;
    }
    .game b {
      font-size: var(--title-sm);
    }
    .game .hint {
      grid-column: 1 / -1;
    }
    .go {
      grid-row: 1;
    }
  }
  @media (min-width: 37.5625rem) and (min-height: 62.5rem) and (orientation: portrait) {
    .studio a.game {
      grid-template-columns: 12.5rem minmax(0, 1fr) auto;
    }
  }
  .hint,
  .done {
    font: var(--weight-text) var(--text-sm) / var(--line-text) var(--font-text);
  }
  .done {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
</style>
