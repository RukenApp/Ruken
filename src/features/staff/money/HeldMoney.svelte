<!-- Held payouts (staff.html #heldpay, #letgoq, #fakeq, #tinq): money that isn't paid yet, who held it and what its maker reads. One person holds. Paying
     it after all, or giving it to the makers' pool, takes two and six numbers. A Checker sees all of it and has no buttons. Reference: Xbox Game Pass
     tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Row from "../../../lib/ui/Row.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import AskCard from "../AskCard.svelte";
  import { ASK_WHY_LONGEST, type AskRow, type CodeProblem } from "../rooms/asks.browser.ts";
  import { askToEnd, type HeldMoneyRow, type HoldsView } from "../rooms/holds.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, monthOf } from "../views.ts";
  import CodeBox from "./CodeBox.svelte";
  import HeldAccounts from "./HeldAccounts.svelte";

  type End = "pay" | "fake";
  /** For the catalogue. */
  interface Sample {
    id: string;
    end: End;
    why?: string;
    code?: string;
    problem?: CodeProblem;
    saving?: boolean;
    says?: string;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: HoldsView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.hold,
    { reasons } = pickMoneyWords(locale).held,
    start = untrack(() => sample);
  let picked = $state(start && { id: start.id, end: start.end }),
    why = $state(start?.why ?? ""),
    code = $state(start?.code ?? ""),
    problem = $state(start?.problem),
    says = $state(start?.says ?? "");
  let saving = $state(!!start?.saving),
    answering = $state(""),
    language = $state(false),
    toast = $state({ message: "", bad: false }),
    top: HTMLElement;
  /** The hold on the card. Null when it ended meanwhile, and then the card is gone too. */
  const open = $derived(view.rows.find(({ id }) => id === picked?.id) ?? null);
  const named = (month: string) => monthOf(month + "-15", locale),
    studioOf = ({ studio }: HeldMoneyRow) => studio ?? words.shell.left;
  const thing = (one: HeldMoneyRow) => one.game ?? studioOf(one),
    amount = ({ cents }: HeldMoneyRow) => dollars(cents, locale);

  function close() {
    const was = picked;
    [picked, why, code, problem, says] = [undefined, "", "", undefined, ""];
    void tick().then(() =>
      giveFocus(top?.querySelector<HTMLElement>(`[data-held="${was?.id}"] [data-end=${was?.end}]`) ?? top, {
        preventScroll: true,
      }),
    );
  }
  async function press() {
    if (saving || !open || !picked || code.length < 6) return;
    if (!why.trim()) {
      says = words.shell.noWhy;
      return;
    }
    [saving, says, toast] = [true, "", { message: "", bad: false }];
    const { id, end } = picked,
      creator = !!open.pay,
      answer = await askToEnd(id, { end, why: why.trim(), code, alone: open.alone }, words);
    if (answer.code) {
      [saving, code, problem] = [false, "", answer.code];
      return;
    }
    await onagain();
    await tick();
    saving = false;
    // With no answer it may have been kept all the same, and then the page shows it.
    const now = view.rows.find(one => one.id === id),
      kept = !!answer.late && (!now || !!now.ask);
    if (answer.says && !kept && now && !now.ask) {
      says = answer.says;
      return;
    }
    toast =
      answer.says && !kept
        ? { message: answer.says, bad: true }
        : {
            message: !now
              ? end === "pay"
                ? w.paid
                : creator
                  ? w.creatorDone
                  : w.faked
              : end === "pay"
                ? w.askedPay
                : creator
                  ? w.creatorAsked
                  : w.askedFake,
            bad: false,
          };
    [picked, why, code, problem] = [undefined, "", "", undefined];
    await tick();
    giveFocus(top, { preventScroll: true });
  }
  /** Looks again when no answer to an ask came. */
  async function late(ask: AskRow) {
    await onagain();
    await tick();
    return view.rows.some(one => one.ask?.id === ask.id) ? null : desk.two.late;
  }
</script>

<StaffPage
  {onback}
  title={w.title}
  room="money_held"
  back="/staff/desk"
  phase={saving ? "saving" : open || answering ? "asking" : view.rows.length ? "ready" : "empty"}
  blocked={!!open}
>
  <div class="tiles" tabindex="-1" bind:this={top}>
    <p>{w.line}{view.two && !view.rows.some(row => row.pay) ? " " + w.two : ""}</p>
    {#each view.rows as one (one.id)}
      <div data-held={one.id}>
        <Tile title={w.one(one.game ? `${one.game} · ${studioOf(one)}` : studioOf(one), amount(one))}>
          <p>{named(one.month)}</p>
          {#if one.pay}
            <p>{w.source(one.pay.source ?? words.shell.left)} · {w.creatorTwo}</p>
            {#if one.pay.studioFirst}<p>{w.studioFirst}</p>{/if}
            {#if one.pay.conflict && !one.own}<p>{w.conflict}</p>{/if}
          {/if}
          <p class="hint">{w.by(one.by ?? words.shell.left, dayOf(one.at, locale))}</p>
          <p class="said">{w.reads(reasons[one.says])}</p>
          {#if one.note}<p class="said">{w.noted(one.note)}</p>{/if}
          {#if one.own}<p>{w.own}</p>{:else}<HeldAccounts accounts={one.accounts} pay={one.pay} />{/if}
          {#if one.stays}<p>{one.stays < one.cents ? w.stays(dollars(one.stays, locale)) : w.gone}</p>{/if}
          {#if one.asked && !one.ask}<p>{desk.two.waiting}</p>{/if}
          {#if view.can && !one.asked && !one.pay?.studioFirst && !one.pay?.conflict && !(one.pay && one.own)}
            <div class="ends">
              <Button
                wide
                variant="quiet"
                data-end="pay"
                state={saving || one.stays >= one.cents ? "disabled" : "rest"}
                onclick={() => (picked = { id: one.id, end: "pay" })}
              >
                {w.pay}
              </Button>
              <Button
                wide
                variant="quiet"
                data-end="fake"
                state={saving ? "disabled" : "rest"}
                onclick={() => (picked = { id: one.id, end: "fake" })}
              >
                {w.fake}
              </Button>
            </div>
          {/if}
        </Tile>
        {#if one.ask}
          <AskCard
            ask={one.ask}
            now={view.now}
            blocked={(!!answering && answering !== one.id) || saving}
            bind:asking={
              () => answering === one.id,
              on => {
                if (on) answering = one.id;
                else if (answering === one.id) answering = "";
              }
            }
            onlate={late}
            onanswered={async ({ said, done }) => {
              toast = { message: said, bad: !done };
              await onagain();
              await tick();
              giveFocus(top, { preventScroll: true });
            }}
          />
        {/if}
      </div>
    {:else}
      <EmptyState icon="lock" title={w.none} line={w.noneLine} />
    {/each}
    {#if view.rows.length && (!view.can || !view.rows.some(row => row.pay))}<p class="hint">
        {view.can ? w.pool : w.notYours}
      </p>{/if}
    <div><Row icon="search" title={desk.plays.pick} href="/staff/money-held/plays" /></div>
  </div>
</StaffPage>
{#if open && picked}
  {@const pays = picked.end === "pay"}
  {@const moves = dollars(open.cents - (pays ? open.stays : 0), locale)}
  <Card
    open
    scrolls
    look="solid"
    title={pays ? w.payAsk(thing(open), moves) : w.fakeAsk}
    busy={saving}
    holdsWords={!!why.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{pays ? w.payLine : open.pay ? w.creatorFake : w.fakeLine(thing(open), moves, named(view.pool))}</p>
    {#if pays && open.stays}<p>{w.stays(dollars(open.stays, locale))}</p>{/if}
    {#if pays && open.until}<p>{w.suspended(studioOf(open), dayOf(open.until, locale))}</p>{/if}
    <p>{open.alone ? desk.two.alone : desk.two.needs}</p>
    <TextArea
      label={words.secondYes.sayWhy}
      hint={w.noNames}
      most={ASK_WHY_LONGEST}
      disabled={saving}
      bind:value={why}
      oninput={() => (says = "")}
    />
    <CodeBox bind:value={code} {problem} busy={saving} />
    {#snippet actions()}
      <p class="hint">{words.shell.inRecord}</p>
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        state={saving ? "busy" : code.length < 6 ? "disabled" : "rest"}
        busyWord={words.shell.saving}
        onclick={press}
      >
        {open.alone ? desk.two.asks[pays ? "hold_paid" : "hold_fake"].yes : desk.two.askYes}
      </Button>
      <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={close}>{w.keep}</Button>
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
  .tiles,
  [data-held] {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .tiles:focus {
    outline: none;
  }
  .ends {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
    gap: var(--space-3);
  }
  p {
    margin: 0;
  }
  .said {
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
