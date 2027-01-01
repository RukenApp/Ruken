<!-- Payday (staff.html #payrun, .mine, .yesq, .sending, .approved, .pfail, .stopq, .stopped, .all): who would be paid and how much, one person who starts it and another
     who says yes, what became of each payout, and Stop at any moment. The lists before it are under it. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Row from "../../../lib/ui/Row.svelte";
  import StatTile from "../../../lib/ui/StatTile.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import AskCard from "../AskCard.svelte";
  import { ASK_WHY_LONGEST, type AskRow, type CodeProblem } from "../rooms/asks.browser.ts";
  import type { LostPay as Lost } from "../rooms/lost-pay.browser.ts";
  import { accountAddress } from "../rooms/find.browser.ts";
  import { playsQuery } from "../rooms/plays.browser.ts";
  import { askWallet, askedSaid } from "../rooms/who-paid.browser.ts";
  import {
    failedWhy,
    pressPayday,
    type PaydayLookRow,
    type PaydayView,
    type PayRow,
    type Short,
    type Some,
    type StartAnswer,
  } from "../rooms/payday.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, monthOf, waited } from "../views.ts";
  import CodeBox from "./CodeBox.svelte";
  import LostPay, { type LostSample } from "./LostPay.svelte";

  type Press = "start" | "stop";
  /** For the catalogue. */
  interface Sample {
    wallet?: string;
    asking?: Press;
    code?: string;
    problem?: CodeProblem;
    why?: string;
    saving?: Press;
    says?: string;
    short?: Short;
    notAsked?: number;
    all?: boolean;
    /** Of the first payout nobody can explain. */ lost?: LostSample;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: PaydayView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.payday,
    start = untrack(() => sample),
    PAGE = 50,
    LOOKS = 10;
  let shown = $derived(view),
    asking = $state(start?.asking),
    code = $state(start?.code ?? ""),
    problem = $state(start?.problem),
    why = $state(start?.why ?? "");
  let saving = $state(start?.saving),
    says = $state(start?.says ?? ""),
    short = $state.raw(start?.short),
    notAsked = $state(start?.notAsked ?? 0),
    answering = $state(false),
    language = $state(false);
  let most = $state(start?.all ? PAGE : 0),
    toast = $state({ message: "", bad: false }),
    top: HTMLElement;
  let looked = $state.raw<Lost[]>([]),
    lostOpen = $state(""),
    wallet = $state(start?.wallet ?? ""),
    rows = $state(LOOKS);
  const money = (cents: number) => dollars(cents, locale),
    day = (at: string) => dayOf(at, locale),
    named = (month: string) => monthOf(month + "-15", locale),
    nameOf = (name: string | null) => name ?? words.shell.left;
  const run = $derived(shown.run),
    next = $derived(shown.next),
    stands = $derived(short ? "short" : shown.state),
    title = $derived(shown.day ? w.title(day(shown.day)) : w.name);
  const some = (rows: readonly PayRow[]): Some => ({
      n: rows.length,
      cents: rows.reduce((all, { cents }) => all + cents, 0),
    }),
    said = ({ n, cents }: Some) => w.way(n, money(cents));
  const of = (...states: PayRow["state"][]) => shown.people.filter(({ state }) => states.includes(state));
  /** What was sent and wasn't sent back. */
  const gone = $derived(some(of("sending", "sent", "paid"))),
    failed = $derived(of("failed", "returned")),
    leftOut = $derived(of("left_out").filter(({ reason }) => reason !== "stopped"));
  const listed = $derived(some(shown.people)),
    ways = $derived(
      (["bank", "usdc"] as const)
        .map(kind => ({ kind, sum: some(shown.people.filter(({ way }) => way?.kind === kind)) }))
        .filter(({ sum }) => sum.n),
    );
  const first = $derived(
      stands === "done" && !of("sent").length
        ? w.paid
        : stands === "approved" || stands === "sending" || (!next && !shown.ask)
          ? w.sent
          : w.toPay,
    ),
    counted = $derived(first === w.toPay ? listed : gone);
  const breakdown = $derived(
    shown.creators
      ? w.roles(counted.n, first === w.toPay ? shown.creators.listed : shown.creators.sent)
      : w.people(counted.n),
  );
  const stops = $derived(shown.can && !!run && !run.ended && shown.state !== "done"),
    amount = $derived(money(next?.cents ?? 0));
  /** With those a press here explained, which the page doesn't list any more. */
  const lost = $derived([...shown.lost, ...looked.filter(({ id }) => !shown.lost.some(one => one.id === id))]);
  const place = ({ way }: PayRow) => way && (way.kind === "bank" ? w.toBank : w.toWallet)(way.last4);
  const OUT: Record<string, string> = {
    suspended: w.leftOut.suspended,
    "no-way": w.leftOut.way,
    "bank-no": w.leftOut.way,
    confirm: w.leftOut.confirm,
    checking: w.leftOut.check,
    "check-no": w.leftOut.check,
    tax: w.leftOut.tax,
    nothing: w.leftOut.nothing,
    owes: w.leftOut.nothing,
  };

  function close() {
    const was = asking;
    [asking, code, problem, why, says] = [undefined, "", undefined, "", ""];
    void tick().then(() =>
      giveFocus(top?.querySelector<HTMLElement>(`[data-press=${was}]`) ?? top, { preventScroll: true }),
    );
  }
  async function press(what: Press) {
    const told = why.trim();
    if (saving || (what === "start" && (!next || code.length < 6))) return;
    if (what === "stop" && !told) {
      says = words.shell.noWhy;
      return;
    }
    const { alone } = shown,
      had = run?.id ?? null;
    [saving, says, short, notAsked, toast] = [what, "", undefined, 0, { message: "", bad: false }];
    const list = next && { count: next.count, cents: next.cents, hash: next.hash };
    const answer =
      what === "start"
        ? await pressPayday<StartAnswer>(null, { code, alone, list }, words)
        : await pressPayday<PaydayView>(had, { stop: true, why: told }, words);
    if (answer.code) {
      [saving, code, problem] = [undefined, "", answer.code];
      return;
    }
    const now = answer.now && "view" in answer.now ? answer.now.view : (answer.now ?? answer.view);
    if (now) shown = now;
    else {
      await onagain();
      await tick();
    }
    // With no answer it may have been kept all the same, and then the page shows it.
    const kept =
      !!answer.late &&
      (what === "start" ? !!shown.run && shown.run.id !== had && !shown.run.ended : !!shown.run?.ended);
    if (answer.now && "view" in answer.now) notAsked = answer.now.notAsked;
    [saving, asking, code, problem, why] = [undefined, undefined, "", undefined, ""];
    [says, short] = [answer.short || kept ? "" : (answer.says ?? ""), answer.short];
    if (!says && !short)
      toast = {
        message: what === "stop" ? w.stopped : shown.state === "asked" ? w.lost.asked : w.approved(day(shown.day!)),
        bad: false,
      };
    await tick();
    giveFocus(top, { preventScroll: true });
  }
  async function pressed({ pay, said: message, bad }: { pay?: Lost | null; said: string; bad: boolean }) {
    if (pay) looked = [pay, ...looked.filter(({ id }) => id !== pay.id)];
    toast = { message, bad };
    await onagain();
  }
  const PEOPLE = "/staff/money/people";
  const lookTitle = (one: PaydayLookRow) =>
    one.kind === "few" || one.kind === "players"
      ? w.look[one.kind]
      : one.kind === "own"
        ? w.look.own(one.n)
        : one.kind === "wallet"
          ? (one.first ? w.look.firstWallet : w.look.wallet)(nameOf(one.name))
          : one.kind === "young"
            ? w.look.young(one.name ?? desk.plays.game, money(one.cents))
            : w.look.big(nameOf(one.name), money(one.cents));
  const lookLine = (one: PaydayLookRow) =>
    one.kind === "few"
      ? w.look.same(one.people, one.games)
      : one.kind === "players"
        ? [one.young && w.look.newPlayers, one.refunded && w.look.refunds].filter(Boolean).join(" ")
        : one.kind === "own"
          ? undefined
          : one.kind === "wallet"
            ? w.look.walletLine(day(one.at))
            : one.kind === "young"
              ? w.look.youngLine
              : w.look.bigLine;
  function lookHref(one: PaydayLookRow) {
    if (one.kind === "own") return undefined;
    if (one.kind === "young")
      return shown.holds ? "/staff/money-held/plays?" + playsQuery({ month: shown.month, game: one.id }) : undefined;
    const open = one.kind === "few" || one.kind === "players" ? one.open : one.name;
    return shown.opens && open ? accountAddress(one.id) : undefined;
  }
  const NOT = { ...desk.who.why, ...w.look.not, own: desk.who.not.own };
  /** Asks someone whether their new wallet is theirs, which takes them off the list until they say yes. */
  async function askThem({ id, name }: PaydayLookRow) {
    if (wallet) return;
    [wallet, says, toast] = [id, "", { message: "", bad: false }];
    const answer = await askWallet(id, words);
    await onagain();
    await tick();
    const asked =
      !answer.says ||
      (!!answer.late && !shown.look?.some(one => one.kind === "wallet" && one.id === id && one.not !== "confirm"));
    [wallet, toast] = ["", { message: asked ? askedSaid(nameOf(name), answer.why, desk) : answer.says!, bad: !asked }];
    await tick();
    giveFocus(top, { preventScroll: true });
  }
  /** Looks at the payday again when no answer to its ask came. */
  async function late({ id }: AskRow) {
    await onagain();
    await tick();
    return shown.ask?.id === id ? null : desk.two.late;
  }
</script>

{#snippet paid(one: PayRow)}<li>
    <Row
      icon="coin"
      title="{nameOf(one.name)} · {money(one.cents)}"
      line={place(one) ?? ""}
      href="/staff/money/payday?{shown.owed || !run ? '' : `list=${run.id}&`}payout={one.paid}"
    />
  </li>{/snippet}
{#snippet person(one: PayRow, line: string)}<li>
    <span>{nameOf(one.name)} · {money(one.cents)}</span><small>{line}</small>
  </li>{/snippet}

<StaffPage
  {onback}
  {title}
  tab={w.name}
  over={desk.title}
  room="money"
  back="/staff/money"
  phase={saving ? "saving" : asking || answering || lostOpen ? "asking" : "ready"}
  blocked={!!asking}
>
  <div class="tiles" data-payday={stands} tabindex="-1" bind:this={top}>
    {#if shown.owed}<p>
        {[
          shown.finalOn && w.closed(named(shown.month), day(shown.finalOn)),
          next || shown.ask ? w.line(money(shown.owed.least), money(shown.owed.all)) : "",
        ]
          .filter(Boolean)
          .join(" ")}
      </p>{/if}
    {#if shown.waitsFor}<p data-waits>{w.notYet(named(shown.waitsFor))}</p>{/if}
    {#if shown.off && (next || stops)}<p data-off><b>{w.off}</b></p>{/if}
    {#if notAsked}<p class="hint">{w.notAsked(notAsked)}</p>{/if}
    {#if stands === "approved"}<p>{w.approved(day(shown.day!))}</p>{/if}
    {#if stands === "sending"}<p>{w.sending(gone.n, listed.n)}</p>{/if}
    {#if stands === "done"}<p>{w.done}</p>{/if}
    {#if short}
      <Tile title={w.short}><p>{w.shortLine(money(short.has), money(short.needs))}</p></Tile>
    {:else if run?.ended}
      <Tile title={stands === "short" ? w.short : w.stopped}>
        {#if run.ended.person}<p class="said">
            {w.stoppedBy(nameOf(run.ended.by), run.ended.why)}
          </p>{:else if stands !== "short"}<p>{run.ended.why}.</p>{/if}
        <p>{run.went.n ? w.somePaid(run.went.n) : w.nobodyPaid}</p>
        {#if run.onWay}<p>{w.onWay(run.onWay)}</p>{/if}
      </Tile>
    {/if}
    {#if shown.ask}
      <AskCard
        ask={shown.ask}
        now={shown.now}
        blocked={answering || !!saving || !!asking || !!lostOpen || !!wallet}
        bind:asking={answering}
        onlate={late}
        onanswered={async ({ said, done }) => {
          toast = { message: said, bad: !done };
          await onagain();
          await tick();
          giveFocus(top, { preventScroll: true });
        }}
      />
    {/if}
    {#each lost as one, i (one.id)}
      <LostPay
        pay={one}
        now={shown.now}
        can={shown.can}
        blocked={answering || !!saving || !!asking || (!!lostOpen && lostOpen !== one.id)}
        sample={i ? undefined : start?.lost}
        onpressed={pressed}
        {onagain}
        bind:busy={
          () => lostOpen === one.id,
          on => {
            if (on) lostOpen = one.id;
            else if (lostOpen === one.id) lostOpen = "";
          }
        }
      />
    {/each}
    {#if shown.look}
      <Tile title={w.look.title}>
        {#if !shown.look.length}<p>{w.look.none}</p>{:else}
          <p class="hint">{w.look.line}</p>
          <ul data-look>
            {#each shown.look.slice(0, rows) as one (one.kind + one.id)}
              <li>
                <Row
                  icon={one.kind === "own" ? "lock" : one.kind === "young" ? "flag" : "coin"}
                  title={lookTitle(one)}
                  line={lookLine(one)}
                  value={one.kind === "young" && shown.holds ? w.look.plays : undefined}
                  href={lookHref(one)}
                />
                {#if one.kind === "wallet" && one.ask}<Button
                    variant="quiet"
                    state={wallet === one.id
                      ? "busy"
                      : wallet || saving || asking || answering || lostOpen
                        ? "disabled"
                        : "rest"}
                    busyWord={words.shell.saving}
                    onclick={() => askThem(one)}
                  >
                    {w.look.confirm}
                  </Button>{/if}
                {#if one.kind === "wallet" && one.not}
                  <small data-not={one.not}>{NOT[one.not]}</small>
                  {#if shown.holds && (one.not === "newer" || one.not === "leaving")}<Row
                      icon="lock"
                      title={w.holdOne}
                      href="/staff/money-held/plays?{playsQuery({ month: shown.month, at: one.handle ?? undefined })}"
                    />{/if}
                {/if}
              </li>
            {/each}
          </ul>
          {#if shown.look.length > rows}<Button wide variant="quiet" onclick={() => (rows += PAGE)}>
              {w.more}
            </Button>{/if}
        {/if}
      </Tile>
    {/if}
    {#if stands !== "not-yet"}
      <div class="stats">
        <StatTile label={first} value={money(counted.cents)} line={breakdown} />
        {#if shown.owed}
          {#if shown.owed.held}<StatTile
              label={w.held}
              value={money(shown.owed.held)}
              line={w.notIn}
              href={shown.holds ? "/staff/money-held" : undefined}
            />{/if}
          {#if shown.owed.small.n}<StatTile
              label={w.next}
              value={money(shown.owed.small.cents)}
              line={w.under(shown.owed.small.n, money(shown.owed.least))}
              href="{PEOPLE}?tab=small"
            />{/if}
          {#if shown.owed.cant.n}<StatTile
              label={w.cant}
              value={money(shown.owed.cant.cents)}
              line={w.people(shown.owed.cant.n)}
              href={PEOPLE}
            />{/if}
        {/if}
      </div>
    {/if}
    {#if ways.length}
      <Tile title={w.how}>
        <dl>
          {#each ways as { kind, sum } (kind)}<div data-way={kind}>
              <dt>{kind === "bank" ? w.bank : w.wallet}</dt>
              <dd>{said(sum)}</dd>
            </div>{/each}
        </dl>
      </Tile>
    {/if}
    {#if run?.yes || (run && !shown.ask && !next)}
      <Tile title={desk.two.title}>
        <p>
          {run.mine
            ? desk.two.you(waited(run.at, shown.now, locale))
            : desk.two.started(nameOf(run.by), waited(run.at, shown.now, locale))}
        </p>
        {#if run.yes}<p>
            {desk.two.yes(nameOf(run.yes.by), waited(run.yes.at, shown.now, locale))}{run.yes.alone
              ? ` · ${words.shell.alone}`
              : ""}
          </p>{/if}
      </Tile>
    {/if}
    {#if failed.length}
      <Tile title={w.failed(failed.length, money(some(failed).cents))}>
        <ul data-failed>
          {#each failed as one, i (i)}{@render person(
              one,
              [place(one), failedWhy(one, desk)].filter(Boolean).join(" · "),
            )}{/each}
        </ul>
        <p class="hint">{w.failedLine}</p>
        <div><Row icon="you" title={w.seeCant} href={PEOPLE} /></div>
      </Tile>
    {/if}
    {#if leftOut.length}
      <Tile title={w.cant}>
        <ul data-left>
          {#each leftOut as one, i (i)}{@render person(one, OUT[one.reason ?? ""] ?? w.missed)}{/each}
        </ul>
      </Tile>
    {/if}
    {#if shown.people.length}
      <Tile title={w.allTitle(shown.people.length)}>
        {#if most || shown.people.some(({ twice }) => twice)}
          <ul data-all>
            {#each shown.people.filter(({ twice }, i) => twice || i < most) as one, i (i)}{#if one.paid && shown.can}{@render paid(
                  one,
                )}{:else}{@render person(
                  one,
                  [place(one), one.twice && w.twice].filter(Boolean).join(" · "),
                )}{/if}{/each}
          </ul>
        {/if}
        {#if most < shown.people.length}<Button wide variant="quiet" onclick={() => (most += PAGE)}>
            {most ? w.more : w.all(shown.people.length)}
          </Button>{/if}
      </Tile>
    {/if}
    {#if (next || shown.ask) && shown.holds}<div>
        <Row icon="lock" title={w.holdOne} href="/staff/money-held/plays?{playsQuery({ month: shown.month })}" />
      </div>{/if}
    {#if says && !asking}<FieldError text={says} />{/if}
    {#if next && !next.count}<p>{w.nobody}</p>
    {:else if next && shown.can}
      {#if next.refused}<p class="hint">{w.refused(next.refused)}</p>{/if}
      <Button
        wide
        data-press="start"
        state={saving || lostOpen || wallet ? "disabled" : "rest"}
        onclick={() => {
          asking = "start";
          says = "";
        }}
      >
        {run ? w.again : w.start}
      </Button>
    {/if}
    {#if stops}<Button
        wide
        variant="quiet"
        data-press="stop"
        state={saving || answering || lostOpen || wallet ? "disabled" : "rest"}
        onclick={() => {
          asking = "stop";
          says = "";
        }}
      >
        {w.stop}
      </Button>{/if}
    {#if shown.before.length}
      <Tile title={w.before}>
        <div>
          {#each shown.before as one (one.id)}<Row
              icon="coin"
              title={w.title(day(one.day))}
              line="{w.states[one.state]} · {said(one.went)}"
              href="/staff/money/payday?list={one.id}"
            />{/each}
        </div>
      </Tile>
    {/if}
  </div>
</StaffPage>
{#if asking === "start" && next}
  <Card
    open
    scrolls
    look="solid"
    title={w.yesAsk(amount, next.count)}
    busy={saving === "start"}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{w.yesLine(day(shown.day!))}</p>
    {#if next.refused}<p>{w.refused(next.refused)}</p>{/if}
    <p>{shown.alone ? desk.two.alone : desk.two.needs}</p>
    <CodeBox bind:value={code} {problem} busy={saving === "start"} />
    {#snippet actions()}
      <p class="hint">{words.shell.inRecord}</p>
      <Button
        wide
        state={saving ? "busy" : code.length < 6 ? "disabled" : "rest"}
        busyWord={w.starting}
        onclick={() => press("start")}
      >
        {shown.alone ? w.yesGo : desk.two.askYes}
      </Button>
      <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={close}>{desk.two.back}</Button>
    {/snippet}
  </Card>
{:else if asking === "stop"}
  <Card
    open
    scrolls
    look="solid"
    title={w.stopAsk}
    busy={saving === "stop"}
    holdsWords={!!why.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{w.stopLine}</p>
    <TextArea
      label={words.secondYes.sayWhy}
      hint={desk.hold.noNames}
      most={ASK_WHY_LONGEST}
      disabled={!!saving}
      bind:value={why}
      oninput={() => (says = "")}
    />
    {#snippet actions()}
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        variant="danger"
        state={saving ? "busy" : "rest"}
        busyWord={words.shell.saving}
        onclick={() => press("stop")}
      >
        {w.stopGo}
      </Button>
      <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={close}>{desk.two.back}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}
{#if toast.message}<Toast
    message={toast.message}
    kind={toast.bad ? "note" : "plain"}
    ongone={() => (toast = { message: "", bad: false })}
  />{/if}

<style>
  .tiles {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .tiles:focus {
    outline: none;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: var(--space-3);
  }
  .stats :global(.stat) {
    background: var(--felt-raised);
  }
  p,
  dl,
  dd,
  ul {
    margin: 0;
  }
  ul {
    display: grid;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    gap: var(--space-1);
  }
  dl div {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-1) var(--space-3);
  }
  dl div,
  li {
    padding: var(--space-2) 0;
    overflow-wrap: anywhere;
  }
  /* A row brings its own line, or is a button and needs none. */
  li:not(:has(> :global(.row:first-child))) {
    border-top: var(--thin-line) solid var(--wash);
  }
  dt,
  small,
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .said {
    overflow-wrap: anywhere;
  }
  b {
    font-weight: var(--weight-strong);
  }
</style>
