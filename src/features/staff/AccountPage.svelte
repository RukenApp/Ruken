<!-- One account (staff.html #acct): who they are, their page and games, what was reported and what staff did, with the
     personal details behind a why. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack, type ComponentProps } from "svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import PutUpPictures, { type Sample as LockSample } from "./PutUpPictures.svelte";
  import type { AccountView, GameState } from "./rooms/find.browser.ts";
  import AccountCall, { type Sample as CallSample } from "./AccountCall.svelte";
  import AskCard, { type Sample as AskSample } from "./AskCard.svelte";
  import RefundTile, { type Sample as RefundSample } from "./RefundTile.svelte";
  import StaffNote, { type Sample as NoteSample } from "./StaffNote.svelte";
  import StaffPage from "./StaffPage.svelte";
  import { askedFor } from "./record-lines.ts";
  import { dayOf, monthOf, visit, waited } from "./views.ts";
  import WhyGate, { type Sample as WhySample } from "./WhyGate.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let {
    view,
    onback,
    why,
    note,
    call,
    answer,
    lock,
    refund,
  }: {
    view: AccountView;
    onback?: () => void;
    /** For the catalogue. */ why?: WhySample;
    note?: NoteSample;
    call?: CallSample;
    answer?: AskSample;
    lock?: LockSample;
    refund?: RefundSample;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.account,
    { state: games } = pickMakerWords(locale).studio;
  const states: Record<GameState, string> = {
    draft: games.draft,
    waiting: games.waiting,
    live: games.live,
    sent_back: games.sentBack,
    taken_off: games.off,
    taken_down: games.refused,
  };
  /** Which card is over the page. Everything under one takes no press. */
  let whying = $state(false),
    noting = $state(false),
    calling = $state(false),
    answering = $state(false),
    locking = $state(false),
    refunding = $state(false),
    paying = $state(false);
  const blocked = $derived(whying || noting || calling || answering || locking || refunding || paying);
  /** As it came, until a press here changes it. */
  let standing = $derived(view.standing),
    payments = $derived(view.refund);
  const s = words.standing,
    hold = $derived(standing.hold),
    counted = $derived(standing.strikes.filter(({ state }) => state === "counts").length);
  /** What the account is now. A press here can suspend it, or end the suspension it came with. */
  const stands = $derived(
    view.state === "leaving"
      ? view.state
      : hold
        ? hold.until
          ? "paused"
          : "gone"
        : view.state !== "paused"
          ? view.state
          : view.games.length
            ? "maker"
            : "member",
  );
  const since = $derived(monthOf(view.since, locale));

  /** The sentence for each line there is about an account itself. The Record room has every other kind. */
  const did = words.record.did;
  const sentences: Record<string, (who: string, about: string) => string> = {
    "account.note": did.note,
    "account.strike": did.strike,
    "account.hold": did.suspended,
    "account.lift": did.lifted,
    "refund.done": did.refund,
    "refund.also": did.refundToo,
    "refund.refused": did.refundNo,
    "refund.ask": did.asked,
    "account.ban": did.gone,
    "ask.make": did.asked,
    "ask.refuse": did.saidNo,
    "ask.take_back": did.tookBack,
  };
  /** As it came, until a press here adds a line. */
  let lines = $derived(view.happened);
  async function reread() {
    try {
      const response = await fetch(`/api/staff/accounts/${view.id}/happened`, {
        signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      });
      if (response.ok) lines = (await response.json()) as AccountView["happened"];
    } catch {
      /* The press was kept, and the line is here the next time the page opens. */
    }
  }
  $effect(() => {
    if (standing !== view.standing || payments !== view.refund) void untrack(reread);
  });
  const happened = $derived(
    lines.flatMap(({ id, action, room, by, at }) =>
      sentences[action]
        ? [
            {
              id,
              at,
              title: sentences[action](
                by ?? words.shell.left,
                askedFor({ action, room }, view.name, words) ?? view.name,
              ),
            },
          ]
        : [],
    ),
  );

  let said = $state("");
  /** The ask goes with its answer, so the focus moves to what can be done here now. */
  const answered: ComponentProps<typeof AskCard>["onanswered"] = after => {
    if (after.standing) standing = after.standing;
    if (after.refund) payments = after.refund;
    said = after.said;
    void tick().then(() =>
      giveFocus(
        document.querySelector<HTMLElement>(after.ask.kind === "refund" ? "[data-refund]" : "[data-account-call]"),
        { preventScroll: true },
      ),
    );
  };
</script>

<StaffPage
  {onback}
  title={words.rooms.find}
  room="find"
  back="/staff/find"
  phase="ready"
  blocked={blocked && !refunding}
>
  <h1>{view.name}</h1>
  <Tile title={w.about}>
    <p>{[view.handle && words.shell.address(view.handle), w.since(since)].filter(Boolean).join(" · ")}</p>
    <p>
      {[words.find.states[stands], view.reported && words.find.reported, view.own && w.own].filter(Boolean).join(" · ")}
    </p>
  </Tile>
  <Tile title={w.has}>
    <Row title={w.membership} value={view.member ? w.member : w.noMember} />
    {#if view.extras !== null}<Row title={w.extras} value={w.bought(view.extras)} />{/if}
  </Tile>
  <RefundTile {view} bind:refund={payments} sample={refund} {blocked} bind:asking={refunding} />
  <Tile title={w.pages}>
    {#if view.page && view.handle}
      <Row
        title={w.page[view.page]}
        line={words.shell.address(view.handle)}
        href={view.page === "up" ? "/@" + view.handle : undefined}
      />
    {:else}<p>{w.noPage}</p>{/if}
  </Tile>
  <Tile title={w.games}>
    {#if view.games.length}
      <div>
        {#each view.games as { id, name, state, href } (id)}<Row
            icon="games"
            title={name}
            line={states[state]}
            href={href ?? undefined}
          />{/each}
      </div>
    {:else}<p>{w.noGames}</p>{/if}
  </Tile>
  <Tile
    title={view.own ? w.ownReports : w.reports}
    more={view.decide && view.reports.length ? w.allReports : undefined}
    onmore={() => visit(view.decide!)}
  >
    {#if view.reports.length}
      <div>
        {#each view.reports as { kind, count } (kind)}<Row
            icon="flag"
            title={words.queue.kinds[kind]}
            value={words.count(count)}
          />{/each}
      </div>
    {:else}<p>{w.noReports}</p>{/if}
  </Tile>
  <Tile title={w.strikes}>
    {#each standing.holds.filter(({ state }) => state === "now") as { id, reason, until } (id)}
      <Row icon="lock" title={until ? s.suspended(dayOf(until, locale)) : s.isGone} line={s.reasons[reason]} />
    {/each}
    <p>{s.count(counted)}</p>
    {#if standing.strikes.length || standing.holds.length}
      <div>
        {#each standing.strikes as { id, reason, note, at, fades, state } (id)}
          <Row
            title={s.strike(s.reasons[reason], dayOf(at, locale))}
            line={state === "counts" ? s.fades(dayOf(fades, locale)) : s[state]}
            below={note ? said : undefined}
          />
          {#snippet said()}{note}{/snippet}
        {/each}
        {#each standing.holds.filter(one => one.state !== "now") as { id, reason, at, until, state } (id)}
          <Row
            title={s.wasSuspended(s.reasons[reason], dayOf(at, locale))}
            line={state === "lifted" ? s.lifted : words.safety.endedOn(dayOf(until!, locale))}
          />
        {/each}
      </div>
    {/if}
  </Tile>
  {#snippet side()}
    <WhyGate
      id={view.id}
      own={view.own}
      law={view.law}
      bought={view.extras !== null}
      now={view.now}
      sample={why}
      {blocked}
      bind:asking={whying}
    />
    <PutUpPictures
      at={{ room: "find", account: view.id }}
      name={view.name}
      pictures={view.pictures}
      owner={view.owner}
      sample={lock}
      {blocked}
      bind:asking={locking}
    />
    {#if standing.ask}<AskCard
        ask={standing.ask}
        now={view.now}
        sample={answer}
        {blocked}
        bind:asking={answering}
        onanswered={answered}
      />{/if}
    {#if payments.waits}<AskCard
        ask={payments.waits}
        now={view.now}
        sample={standing.ask ? undefined : answer}
        {blocked}
        bind:asking={paying}
        onanswered={answered}
      />{/if}
    <StaffNote
      id={view.id}
      own={view.own}
      notes={view.notes}
      older={view.olderNotes}
      now={view.now}
      sample={note}
      {blocked}
      bind:asking={noting}
      onadded={reread}
    />
    <AccountCall {view} bind:standing sample={call} {blocked} bind:asking={calling} />
  {/snippet}
  <!-- A line about a press comes a moment after it. Under the buttons on a phone, it moves none of them under a finger. -->
  {#snippet after()}
    <Tile title={w.happened}>
      {#if happened.length}
        <div>
          {#each happened as { id, title, at } (id)}<Row {title} line={waited(at, view.now, locale)} />{/each}
        </div>
      {:else}<p>{view.everyones ? w.nothing : w.ownNothing}</p>{/if}
      {#if !view.everyones}<p class="hint">{words.record.own} {words.record.who}</p>{/if}
    </Tile>
  {/snippet}
</StaffPage>
{#if said}<Toast message={said} ongone={() => (said = "")} />{/if}

<style>
  /* Notes can make this column taller than any window. Stuck in place, its last button could not be scrolled to. */
  :global(.staff aside:has([data-why-gate])) {
    position: static;
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
