<!-- Close a month (staff.html #mclose, .open, .notsame, .closeq, .asked, .cant): what our books say of it, what Coinflow says, and the second
     yes that makes its statements final. Past months are under it. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import { send } from "../../actions/actions.browser.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import AskCard from "../AskCard.svelte";
  import type { AskRow } from "../rooms/asks.browser.ts";
  import {
    CHECK_WAIT_MS,
    CLOSE_WAIT_MS,
    onlyWaits,
    type Closed,
    type CloseView,
    type FinalStop,
    type MonthDifference,
  } from "../rooms/close.browser.ts";
  import { pressTeam } from "../rooms/people.browser.ts";
  import { saveFile } from "../save-file.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, monthOf, waited } from "../views.ts";
  import MonthSeen from "./MonthSeen.svelte";

  type Press = "check" | "final" | "file";
  /** For the catalogue. */
  interface Sample {
    asking?: boolean;
    saving?: Press;
    says?: string;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: CloseView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.close,
    start = untrack(() => sample);
  let shown = $derived(view),
    asking = $state(!!start?.asking),
    saving = $state(start?.saving),
    says = $state(start?.says ?? ""),
    answering = $state(false),
    language = $state(false);
  let toast = $state({ message: "", bad: false }),
    top = $state<HTMLElement>();
  const month = $derived(shown.month),
    check = $derived(month?.check);
  const money = (cents: number) => dollars(cents, locale),
    named = (one: string) => monthOf(one + "-15", locale),
    day = (one: string | null) => (one ? dayOf(one, locale) : "");
  const byLine = ({ asked, yes, alone }: Closed) =>
    alone ? w.byOne(yes ?? words.shell.left) : w.by(asked ?? words.shell.left, yes ?? words.shell.left);
  /** Why nobody can close it now. What the check itself says is above it already. While an ask waits nobody can check again. */
  const stops: Partial<Record<FinalStop, (month: string, from: string) => string>> = {
    earlier: () => w.first,
    early: (month, from) => w.early(named(month), day(from)),
    moved: () => (month?.ask ? w.sinceAsk : w.since),
    unchecked: () => (month?.ask ? w.oldAsk : check ? w.old : ""),
  };
  const why = $derived(month?.stop ? (stops[month.stop]?.(month.month, month.from) ?? "") : "");

  function differs(one: MonthDifference) {
    if (one.what === "more") return w.differ.more(one.count);
    // These have one sum, and the rest have ours and theirs.
    if ("cents" in one)
      return one.what === "sending"
        ? w.differ.sending
        : w.differ.fee(w.differ[one.what === "late_payment" ? "payment" : "refund"](one.id));
    if (one.what === "held") return w.differ.balance(money(Math.abs(one.theirs - one.ours)));
    const { ours, theirs } = one,
      what = w.differ[one.what](one.id);
    return ours === null
      ? w.differ.theirs(what, money(theirs ?? 0))
      : theirs === null
        ? w.differ.ours(what, money(ours))
        : w.differ.amount(what, money(theirs), money(ours));
  }

  /** The file is as long as the month was, so it gets the longer wait too. */
  async function save() {
    if (saving || !month) return;
    [saving, says, toast] = ["file", "", { message: "", bad: false }];
    try {
      const response = await send(
        `/api/staff/money/months/${month.month}/file`,
        { method: "POST", body: { save: true } },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(CHECK_WAIT_MS) })) as typeof fetch,
      );
      if (response.ok) toast = { message: words.record.saved(await saveFile(response)), bad: false };
      else says = response.status === 429 ? words.shell.limited : words.record.noFile;
    } catch {
      says = words.record.noFile;
    }
    saving = undefined;
  }
  /** Whether a month is final. The page may be about the next one by then. */
  const isFinal = (one: string) =>
    shown.month?.month === one ? shown.month.state === "final" : shown.past.some(({ month }) => month === one);
  async function press(what: "check" | "final", body: object) {
    if (saving || !month) return;
    [saving, says, toast] = [what, "", { message: "", bad: false }];
    const { month: one } = month,
      had = check?.id;
    const answer = await pressTeam<CloseView>(
      `money/months/${one}/${what}`,
      "POST",
      crypto.randomUUID(),
      body,
      words,
      what === "final" ? CLOSE_WAIT_MS : CHECK_WAIT_MS,
    );
    if (answer.now) shown = answer.now;
    else {
      await onagain();
      await tick();
    }
    // With no answer it may have been kept all the same, and then the page shows it.
    const kept =
      !answer.now && answer.late && (what === "check" ? !!check && check.id !== had : !!month?.ask || isFinal(one));
    saving = undefined;
    asking = false;
    says = kept ? "" : (answer.says ?? "");
    if (what === "final" && !says) toast = { message: isFinal(one) ? w.saidYes(named(one)) : w.asked, bad: false };
    await tick();
    giveFocus(top, { preventScroll: true });
  }
  /** Looks at the month again when no answer to its ask came. */
  async function late(ask: AskRow) {
    const one = ask.kind === "money_final" ? ask.month : "";
    await onagain();
    await tick();
    return shown.month?.ask?.id === ask.id ? null : isFinal(one) ? w.saidYes(named(one)) : desk.two.late;
  }
</script>

{#snippet fix()}<div><Row icon="edit" title={desk.ruken.rooms.fix} href="/staff/money/fix" /></div>{/snippet}

<StaffPage
  {onback}
  title={month ? w.title(named(month.month)) : w.room}
  tab={w.room}
  over={desk.title}
  room="money"
  back="/staff/money"
  phase={saving ? "saving" : asking || answering ? "asking" : month ? "ready" : "empty"}
  blocked={asking}
>
  {#if month}
    {@const { books, ask } = month}
    <div class="tiles" tabindex="-1" bind:this={top}>
      <p data-when={month.state}>
        {month.state === "final"
          ? w.done(day(month.finalOn))
          : month.state === "open"
            ? w.days(named(month.month))
            : w.waits(day(month.from))}
      </p>
      {#if month.state === "final"}
        <Tile title={w.closed(named(month.month), month.statements)}>
          {#if month.by}<p>{byLine(month.by)}</p>{/if}
          <p class="hint">{w.later}</p>
          {#if shown.can}{@render fix()}{/if}
          <Button
            wide
            variant="quiet"
            state={saving === "file" ? "busy" : "rest"}
            busyWord={words.record.saving}
            onclick={save}
          >
            <Icon name="dl" size="small" />{w.file}
          </Button>
          <p class="hint">{w.fileLine}</p>
        </Tile>
      {/if}
      <Tile title={w.ours}>
        <dl>
          <div>
            <dt>{desk.ruken.in}</dt>
            <dd>{money(books.in)}</dd>
          </div>
          <div>
            <dt>{desk.ruken.owed}</dt>
            <dd>{money(books.owed)}</dd>
          </div>
          <div>
            <dt>{desk.ruken.keeps}</dt>
            <dd>{money(books.keeps)}</dd>
          </div>
          <div>
            <dt>{desk.ruken.fees}</dt>
            <dd>{money(books.fees)}</dd>
          </div>
        </dl>
      </Tile>
      {#if month.state !== "open"}
        <Tile title={w.theirs}>
          <p>{check ? w.checked(waited(check.at, shown.now, locale)) : w.none}</p>
          <!-- Always here, and empty while it is checked, so that each answer is read out. -->
          <p role="status" data-agrees={check && !check.differences.length}>
            <b>
              {!check || saving === "check"
                ? ""
                : !check.differences.length
                  ? w.agrees
                  : onlyWaits(check.differences)
                    ? w.waitsFirst
                    : w.differs}
            </b>
          </p>
          {#if check}
            {#if check.differences.length}<ul>
                {#each check.differences as one, i (i)}<li>{differs(one)}</li>{/each}
              </ul>{/if}
            {#if shown.can && !onlyWaits(check.differences)}{@render fix()}{/if}
            <!-- An ask shows what its own check saw. -->
            {#if !ask}<MonthSeen
                seen={check}
                agrees={!check.differences.length}
                again={month.state === "closed" && shown.can}
              />{/if}
          {/if}
          {#if month.state === "closed" && !ask && shown.can}
            <Button
              wide
              variant={check && !month.stop ? "quiet" : "main"}
              state={saving === "check" ? "busy" : "rest"}
              busyWord={w.checking}
              onclick={() => press("check", { last: check?.id ?? null })}
            >
              {check ? w.again : w.check}
            </Button>
          {/if}
        </Tile>
      {/if}
      {#if ask}
        <AskCard
          {ask}
          now={shown.now}
          blocked={answering || !!saving}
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
      {#if says}<FieldError text={says} />{:else if month.state === "closed" && why}<p class="hint">{why}</p>{/if}
      {#if month.state === "closed" && !ask && shown.can}
        <Button
          wide
          state={month.stop || saving ? "disabled" : "rest"}
          onclick={() => {
            asking = true;
            says = "";
          }}
        >
          {w.go(named(month.month))}
        </Button>
      {/if}
      {#if shown.past.length}
        <Tile title={w.past}>
          <div>
            {#each shown.past as one (one.month)}<Row
                icon="bars"
                title={named(one.month)}
                line={[one.finalOn && w.pastLine(day(one.finalOn)), one.by && byLine(one.by)]
                  .filter(Boolean)
                  .join(" · ")}
                href="/staff/money/close?month={one.month}"
              />{/each}
          </div>
        </Tile>
      {/if}
    </div>
  {:else}
    <EmptyState icon="bars" title={w.noPast} />
  {/if}
</StaffPage>
{#if asking && month && check}
  <Card
    open
    scrolls
    look="solid"
    title={w.ask(named(month.month))}
    busy={saving === "final"}
    onlanguage={() => (language = true)}
    onclose={() => (asking = false)}
  >
    <p>{w.line}</p>
    <p>{shown.alone ? desk.two.alone : desk.two.needs}</p>
    {#snippet actions()}
      <p class="hint">{w.once}</p>
      <Button
        wide
        state={saving ? "busy" : "rest"}
        busyWord={w.checking}
        onclick={() =>
          press("final", { check: check.id, saw: check.payouts?.map(({ id }) => id) ?? [], alone: shown.alone })}
      >
        {shown.alone ? w.go(named(month.month)) : desk.two.askYes}
      </Button>
      <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={() => (asking = false)}>
        {desk.two.back}
      </Button>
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
  p {
    margin: 0;
  }
  dl,
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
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
    border-top: var(--thin-line) solid var(--wash);
    overflow-wrap: anywhere;
  }
  dt,
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  dd {
    margin: 0;
  }
  b {
    font-weight: var(--weight-strong);
  }
</style>
