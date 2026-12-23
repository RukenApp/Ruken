<!-- One account (staff.html #acct): who they are, their page and games, what was reported and what staff did, with the
     personal details behind a why. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import PutUpPictures, { type Sample as LockSample } from "./PutUpPictures.svelte";
  import type { AccountView, GameState } from "./rooms/find.browser.ts";
  import StaffNote, { type Sample as NoteSample } from "./StaffNote.svelte";
  import StaffPage from "./StaffPage.svelte";
  import { visit, waited } from "./views.ts";
  import WhyGate, { type Sample as WhySample } from "./WhyGate.svelte";

  let { view, onback, why, note, lock }: {
    view: AccountView; onback?: () => void; /** For the catalogue. */ why?: WhySample; note?: NoteSample; lock?: LockSample;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale), w = words.account, { state: games } = pickMakerWords(locale).studio;
  const states: Record<GameState, string> = {
    draft: games.draft, waiting: games.waiting, live: games.live, sent_back: games.sentBack, taken_off: games.off, taken_down: games.refused,
  };
  /** Which card is over the page. Everything under one takes no press. */
  let whying = $state(false), noting = $state(false), locking = $state(false);
  const blocked = $derived(whying || noting || locking);
  const since = $derived(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(view.since)));

  /** The sentence for each line there is about an account itself. The Record room has every other kind. */
  const did = words.record.did;
  const sentences: Record<string, (who: string, about: string) => string> = {
    "account.note": did.note, "account.strike": did.strike, "account.hold": did.suspended, "account.lift": did.lifted, "account.refund": did.refund,
  };
  const happened = $derived(view.happened.flatMap(({ id, action, by, at }) =>
    sentences[action] ? [{ id, at, title: sentences[action](by ?? words.shell.left, view.name) }] : []));
</script>

<StaffPage {onback} title={words.rooms.find} room="find" back="/staff/find" phase="ready" {blocked}>
  <h1>{view.name}</h1>
  <Tile title={w.about}>
    <p>{[view.handle && words.shell.address(view.handle), w.since(since)].filter(Boolean).join(" · ")}</p>
    <p>{[words.find.states[view.state], view.reported && words.find.reported, view.own && w.own].filter(Boolean).join(" · ")}</p>
  </Tile>
  <Tile title={w.pages}>
    {#if view.page && view.handle}
      <Row title={w.page[view.page]} line={words.shell.address(view.handle)} href={view.page === "up" ? "/@" + view.handle : undefined} />
    {:else}<p>{w.noPage}</p>{/if}
  </Tile>
  <Tile title={w.games}>
    {#if view.games.length}
      <div>{#each view.games as { id, name, state, href } (id)}<Row icon="games" title={name} line={states[state]} href={href ?? undefined} />{/each}</div>
    {:else}<p>{w.noGames}</p>{/if}
  </Tile>
  <Tile title={view.own ? w.ownReports : w.reports} more={view.decide && view.reports.length ? w.allReports : undefined} onmore={() => visit(view.decide!)}>
    {#if view.reports.length}
      <div>{#each view.reports as { kind, count } (kind)}<Row icon="flag" title={words.queue.kinds[kind]} value={words.count(count)} />{/each}</div>
    {:else}<p>{w.noReports}</p>{/if}
  </Tile>
  <Tile title={w.happened}>
    {#if happened.length}
      <div>{#each happened as { id, title, at } (id)}<Row {title} line={waited(at, view.now, locale)} />{/each}</div>
    {:else}<p>{view.everyones ? w.nothing : w.ownNothing}</p>{/if}
    {#if !view.everyones}<p class="hint">{words.record.own} {words.record.who}</p>{/if}
  </Tile>
  {#snippet side()}
    <WhyGate id={view.id} own={view.own} law={view.law} now={view.now} sample={why} {blocked} bind:asking={whying} />
    <PutUpPictures at={{ room: "find", account: view.id }} name={view.name} pictures={view.pictures} owner={view.owner} sample={lock} {blocked} bind:asking={locking} />
    <StaffNote id={view.id} own={view.own} notes={view.notes} older={view.olderNotes} now={view.now} sample={note} {blocked} bind:asking={noting} />
    {#if view.own}<Tile title={words.call}><p>{view.solo ? w.ownSolo : w.ownCall}</p></Tile>{/if}
  {/snippet}
</StaffPage>

<style>
  /* Notes can make this column taller than any window. Stuck in place, its last button could not be scrolled to. */
  :global(.staff aside:has([data-why-gate])) { position: static; }
  .hint { color: var(--sage); font-size: var(--text-sm); }
</style>
