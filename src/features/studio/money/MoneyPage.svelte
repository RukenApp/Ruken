<!-- Linktree and the App Store's Payments and reports, studio.html#money -->
<script lang="ts">
  import { tick } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import StatTile from "../../../lib/ui/StatTile.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { heldKey, QUESTION_DAYS, type Fans, type MoneyPage, type StudioMoney } from "../../money/money.browser.ts";
  import type { About } from "./ask.ts";
  import type { PoolsOnMoney } from "../../money/creator-pool.ts";
  import Asked from "./Asked.svelte";
  import Asking from "./Asking.svelte";
  import FansCard from "./FansCard.svelte";
  import ShareAsks from "./ShareAsks.svelte";
  import SharesCard from "./SharesCard.svelte";
  import {
    moneyFormat,
    moneyLede,
    moneyNotes,
    moneyState,
    nothingYet,
    ownPart,
    payCard,
    shareWaits,
    statementSays,
    wayIn,
  } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";

  let {
    page,
    visit = (path: string) => location.assign(path),
    pay = "",
    open = false,
    fans = null,
    pools,
    trying = false,
    onretry,
    onasked = async () => {},
  }: {
    pools?: PoolsOnMoney;
    /** Null when it didn't load. */
    page: MoneyPage | null;
    visit?: (path: string) => void;
    /** Where How you're paid is, once there is such a page. Without it nothing here offers a bank. */
    pay?: string;
    /** A maker may ask for new shares. */ open?: boolean;
    /** The fans the maker brought. Null while no maker has a link, and for someone who makes no games. */ fans?: Fans | null;
    trying?: boolean;
    onretry?: () => void;
    /** Reads the page again, with the question that was just sent. */ onasked?: () => Promise<void>;
  } = $props();
  const { locale } = getWords(),
    w = pickMoneyWords(locale),
    f = moneyFormat(locale);
  /** The held money someone asks about, while its card is open. */
  let about = $state.raw<About>(),
    heading = $state<HTMLElement>();
  /** How many statements are there before Older months is pressed. */
  const FIRST = 2;
  /** The studios whose older statements are shown, by their place on the page. */
  const older = new SvelteSet<number>();

  const own = $derived(page?.pay ?? null),
    studios = $derived(page?.studios ?? []),
    many = $derived(studios.length > 1),
    phase = $derived(moneyState(page));
  const off = $derived(own?.state === "off"),
    empty = $derived(!!page && nothingYet(page)),
    young = $derived(page?.under18 ?? false);
  const card = $derived(page && !empty ? payCard(page, w, f) : null),
    canPay = $derived(pay && !off);
  const mine = $derived(page && ownPart(page, w, f));
  const name = (person: string | null) => person ?? w.statement.left;
  /** A line under each name in a studio's shares. */
  const under = ({ shares, waits }: StudioMoney) =>
    waits.map((why, at) => why && shareWaits(why, shares?.people[at]?.name ?? null, w));
  /** An ask that waits for them stands first. One they answered is the last thing on the page. */
  const asks = $derived((page?.asks ?? []).filter(({ answer }) => answer === null)),
    answered = $derived((page?.asks ?? []).filter(({ answer }) => answer !== null));
  /** Shows the rest of a studio's statements, and goes on at the first of them. */
  async function showOlder(event: MouseEvent, studio: number) {
    const list = (event.currentTarget as HTMLElement).closest("[data-statements]");
    older.add(studio);
    await tick();
    giveFocus(list?.querySelectorAll<HTMLElement>("li a")[FIRST]);
  }
</script>

{#snippet myTile()}{#if mine}<StatTile
      label={mine.label}
      value={f.price(mine.cents)}
      line={mine.way ? wayIn(mine.way, w) : undefined}
    />{/if}{/snippet}

{#snippet paidHow()}
  {#if canPay && own && (own.way || (!empty && !young && own.state !== "no-way"))}
    <div class="panel group">
      <h2>{w.ways.title}</h2>
      <div class="line">
        <div>
          <strong>
            {own.state === "bank-no" && own.way?.kind === "bank"
              ? w.ways.said
              : own.way
                ? wayIn(own.way, w)
                : w.pay["no-way"].title}
          </strong>
          {#if own.way && own.state === "bank-no"}<p class="hint">{wayIn(own.way, w)}</p>{:else if own.way && !young}<p
              class="hint"
            >
              {w.ways.here}
            </p>{/if}
        </div>
        <Button variant="quiet" onclick={() => visit(pay)}>{own.way ? w.ways.change : w.pay["no-way"].go}</Button>
      </div>
      {#if own.taxDone && !young}<Row title={w.tax.done} href="/studio/money/tax" />{/if}
    </div>
  {/if}
{/snippet}

<RoomTop
  href="/studio"
  label={!many && studios[0] ? name(studios[0].name) : w.studioName}
  say={!many && studios[0] ? name(studios[0].name) + " · " + w.studio : w.studio}
/>
<section class="studio rk-solid" data-money="page" data-state={phase} data-pay={own?.state}>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{w.title}</h1>
    {#if page && own}<p class="hint">{moneyLede(page, w, f)}</p>{/if}
  </div>
  {#if !page}
    <FailedState title={w.failed} line={w.connection} {trying} {onretry} />
  {:else}
    {#each pools?.asks ?? [] as question (question.id)}
      <div class="panel" data-pool="to-answer">
        <Row
          title={w.pool.wants(name(question.asker))}
          href={"/studio/money/creators/" + question.id}
          line={question.answer === "yes"
            ? w.shares.saidYes
            : question.answer === "no"
              ? w.shares.saidNo
              : w.shares.wantsLine}
          value={w.shares.look}
        />
      </div>
    {/each}
    <ShareAsks {asks} />
    {#if empty}
      {@const add = canPay && !young && !own?.way}
      <EmptyState
        icon="coin"
        title={off ? w.pay.off.title : w.page.none}
        line={off ? w.pay.off.line : add ? together(w.page.noneLine, w.page.noneBank) : w.page.noneLine}
        action={add ? w.pay["no-way"].go : undefined}
        onaction={() => visit(pay)}
      />
    {/if}
    {#each moneyNotes(page, w, f) as { says, late } (says)}<p class="note" data-statement={late ? "late" : undefined}>
        <Icon name="info" /><span>{says}</span>
      </p>{/each}
    {#if card}
      <div class="panel group" data-card>
        <h2>{card.title}</h2>
        <p>{card.line}</p>
        {#if card.go && canPay}<div><Button onclick={() => visit(pay)}>{card.go}</Button></div>{/if}
      </div>
    {/if}
    {#each own?.held ?? [] as held (held.id)}
      <div class="panel group" data-held>
        <h2>{w.held.title(f.price(held.cents))}</h2>
        <p>{w.held.why(w.held.reasons[held.says])}</p>
        {#if !young}<p class="hint">{held.creator ? w.held.creator : w.held.line}</p>{/if}
        {#if held.ask}
          {@const { statement, mayAsk, questions } = held.ask}
          <Asked {questions} />
          {#if !mayAsk}<p class="hint">{w.ask.late(QUESTION_DAYS)}</p>
          {:else if questions.every(({ answer }) => answer !== null)}<div>
              <Button
                variant="quiet"
                aria-label={w.ask.about(f.price(held.cents))}
                onclick={() =>
                  (about = { statement, line: heldKey(held.id), title: w.held.title(f.price(held.cents)), held: true })}
              >
                {w.ask.go}
              </Button>
            </div>{/if}
        {/if}
      </div>
    {/each}
    {#each own?.fake ?? [] as fake (fake.id)}
      <div class="panel group" data-fake>
        <p>{(fake.creator ? w.held.creatorFake : w.held.fake)(f.price(fake.cents))}</p>
        <p class="hint">{f.monthYear(fake.month)}</p>
      </div>
    {/each}
    {#if many}
      {#if mine}<div class="stats">{@render myTile()}</div>{/if}
      {@render paidHow()}
    {/if}
    {#each studios as studio, at (at)}
      <div class="stack" data-studio>
        {#if many}<h2>{name(studio.name)}</h2>{/if}
        {#if !empty}
          <div class="group">
            <div class="stats">
              {#if !many}{@render myTile()}{/if}
              {#each studio.open as { month, cents, final } (month)}<StatTile
                  label={w.page.soFar(f.month(month))}
                  value={f.price(cents)}
                  line={final ? w.page.final(f.day(final)) : undefined}
                />{/each}
              {#if studio.year}<StatTile
                  label={w.page.year(name(studio.name))}
                  value={f.price(studio.year.cents)}
                  line={w.page.upTo(f.month(studio.year.upTo))}
                />{/if}
            </div>
            {#if studio.open.length}<p class="hint">
                {studio.open.some(({ final }) => !final) ? w.page.poolLate : w.page.poolLater}
              </p>{/if}
          </div>
        {/if}
        {#if studio.shares}<SharesCard {visit} studio={studio.shares} {open} small={many} under={under(studio)} />{/if}
        {#if studio.yours && pools?.own}
          {@const pool = pools.own}
          <div class="panel group" data-pool={pool.now?.percent ? "on" : "off"}>
            <svelte:element this={many ? "h3" : "h2"}>{w.pool.title}</svelte:element>
            {#if pool.now?.percent}
              <strong>{w.pool.part(f.percent(pool.now.percent))}</strong>
              <p>{w.pool.parts(f.percent(pool.now.clips), f.percent(100 - pool.now.clips))}</p>
            {:else}<p>{w.pool.off}</p>{/if}
            {#if pool.next && (pool.next.percent !== (pool.now?.percent ?? 0) || (pool.next.percent && pool.next.clips !== pool.now?.clips))}
              <p>
                {pool.next.percent
                  ? w.pool.before(f.day(pool.from + "-01"), f.percent(pool.next.percent)) +
                    " · " +
                    w.pool.parts(f.percent(pool.next.clips), f.percent(100 - pool.next.clips))
                  : w.pool.stops(f.day(pool.from + "-01"))}
              </p>
            {/if}
            {#if pool.ended}<p>{w.pool.ended}</p>{/if}
            {#each pool.games as game (game)}
              <p>
                {f.monthYear(game.month)} · {game.game}<br />{w.pool.paid(
                  f.price(game.cents),
                  game.creators,
                )}{#if game.players !== undefined && game.players >= 10}
                  · {w.pool.players(game.players)}{/if}
              </p>
            {/each}
            <Row title={w.pool.change} href="/studio/money/creators" />
          </div>
        {/if}
        {#if !many}{@render paidHow()}{/if}
        {#if studio.yours && fans}<FansCard {visit} {fans} small={many} />{/if}
        {#if !empty}
          <div class="panel group" data-statements>
            <svelte:element this={many ? "h3" : "h2"}>{w.statements.title}</svelte:element>
            {#if studio.statements.length}
              <ul>
                {#each older.has(at) ? studio.statements : studio.statements.slice(0, FIRST) as statement (statement.id)}
                  <li class="line opens">
                    <span>{statementSays(statement, w, f)}</span><strong>{f.price(statement.cents)}</strong>
                    <a
                      href={resolve("/studio/money/statements/[statement=id]", { statement: statement.id })}
                      aria-label={many
                        ? w.statements.openOf(f.monthYear(statement.month), name(studio.name))
                        : w.statements.openOne(f.monthYear(statement.month))}
                    >
                      {w.statements.open}
                    </a>
                  </li>
                {/each}
              </ul>
              {#if studio.statements.length > FIRST && !older.has(at)}<div>
                  <Button variant="quiet" onclick={event => showOlder(event, at)}>{w.statements.older}</Button>
                </div>{/if}
            {:else}<p class="hint">{w.statements.none}</p>{/if}
          </div>
        {/if}
      </div>
    {/each}
    <ShareAsks asks={answered} />
  {/if}
</section>
<Asking bind:about {onasked} heading={() => heading} />

<style>
  .stats {
    display: grid;
    gap: var(--space-3);
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  }
  .stats > :global(.stat) {
    background: var(--felt-raised);
  }
  .panel :global(.button.quiet) {
    background: var(--felt);
  }
  h3 {
    margin: 0;
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .line {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    padding-block: var(--space-2);
  }
  .opens {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .opens:not(:lang(en)) {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .opens:not(:lang(en)) > span {
      grid-column: 1 / -1;
    }
    .opens:not(:lang(en)) > strong {
      text-align: left;
    }
  }
  /* A month's name starts small in some languages. */
  .opens > span::first-letter {
    text-transform: uppercase;
  }
  li + li {
    border-top: var(--thin-line) solid var(--wash);
  }
  .line strong {
    font-variant-numeric: tabular-nums;
  }
  li > strong {
    text-align: right;
  }
  .note {
    display: flex;
    gap: var(--space-2);
  }
</style>
