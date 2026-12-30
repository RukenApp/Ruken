<!-- One ask that waits for a second yes (staff.html #heldpay .yes2): who asks for what and why, then yes or no, or taking
     back one's own. It is on the account it is about, in the Safety room for a ban, on the Desk for a refund, in Our AI and the Owner room for the AI limit, and in Set up and
     on the Desk for new sign-ups, buying and payouts, and in Close a month and on the Desk for a month, and on its dispute and on the Desk for money that goes back, and under Add a fix line and on the Desk for a fix, and in Payday and on the Desk for a payday, and in Held payouts and on the Desk for held money, and in Payday and on the Desk for what Coinflow wrote about a payout, and in Cash out and on the Desk for Ruken's own money and where it goes. A yes that can let money leave takes the six numbers too. Reference: Xbox Game Pass's one card with one
     main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../lib/words/money/index.ts";
  import { pickMoneyDeskWords } from "../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import CodeBox from "./money/CodeBox.svelte";
  import FixLines from "./money/FixLines.svelte";
  import HeldAccounts from "./money/HeldAccounts.svelte";
  import LossLines from "./money/LossLines.svelte";
  import MonthSeen from "./money/MonthSeen.svelte";
  import {
    ASK_WHY_LONGEST,
    ASK_WORDS,
    placeWords,
    sendAsk,
    type AskRow,
    type CodeProblem,
  } from "./rooms/asks.browser.ts";
  import { MONEY_WAIT_MS } from "./answer.ts";
  import { accountAddress } from "./rooms/find.browser.ts";
  import { fixWords } from "./rooms/fixes.browser.ts";
  import { againstSaid, saidWords } from "./rooms/lost-pay.browser.ts";
  import type { RefundView } from "./rooms/refunds.browser.ts";
  import { switchWords } from "./rooms/set-up.browser.ts";
  import type { Standing } from "./rooms/safety.browser.ts";
  import { dayOf, dollars, monthOf, waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Answer = "yes" | "no" | "take-back";
  export interface Sample {
    answer: Answer;
    typed?: string;
    saving?: boolean;
    says?: string;
    code?: string;
    problem?: CodeProblem;
  }
  let {
    ask,
    now,
    linked = false,
    whole = false,
    sample,
    blocked,
    asking = $bindable(false),
    onanswered,
    onlate,
  }: {
    ask: AskRow;
    now: number;
    /** Shows the way to the account, where this isn't its page. */ linked?: boolean;
    /** Shows all it is about, where this isn't its page. */ whole?: boolean;
    /** For the catalogue. */ sample?: Sample;
    blocked: boolean;
    asking?: boolean;
    /** The ask was answered, or it changed meanwhile. `said` is what to tell the person. */
    onanswered: (after: {
      ask: AskRow;
      standing: Standing | null;
      refund?: RefundView;
      said: string;
      done: Answer | null;
    }) => void;
    /** No answer came to one about money, and it may have been kept: reads the page again, and answers what to say, or null when the ask still waits. */
    onlate?: (ask: AskRow) => Promise<string | null>;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.secondYes,
    desk = pickMoneyDeskWords(locale),
    { reasons } = pickMoneyWords(locale).held;
  const first = untrack(() => sample);
  let answer = $state<Answer | undefined>(first?.answer),
    typed = $state(first?.typed ?? ""),
    saving = $state(!!first?.saving),
    says = $state(first?.says ?? ""),
    language = $state(false);
  let code = $state(first?.code ?? ""),
    problem = $state(first?.problem);
  let tile: HTMLElement;
  $effect.pre(() => {
    asking = !!answer;
  });

  const k = $derived(
      ask.kind === "money_hold_fake" && ask.held?.pay
        ? { ...desk.two.asks.hold_fake, does: desk.hold.creatorFake }
        : ask.kind === "money_fix"
          ? fixWords(ask.fix, desk, locale)
          : ask.kind === "money_payday"
            ? { ...desk.two.asks.payday, does: desk.two.asks.payday.does(dayOf(ask.day, locale)) }
            : { ...w.asks, ...desk.two.asks }[ASK_WORDS[ask.kind]],
    ),
    decides = $derived(ask.seat === "second" || ask.seat === "alone");
  const numbers = $derived(!!ask.code && answer === "yes");
  const amount = $derived("cents" in ask ? dollars(ask.cents, locale) : ""),
    strong = $derived(ask.kind === "ban" ? "danger" : "main");
  const title = $derived.by(() => {
    const by = ask.mine ? w.mine : w.by(ask.by ?? words.shell.left),
      about = ask.about.name ?? words.shell.left;
    return ask.kind === "refund"
      ? w.asks.refund.ask(by, amount, about)
      : ask.kind === "ai_limit"
        ? w.asks.ai_limit.ask(by, amount)
        : ask.kind === "ban"
          ? w.asks.for_good.ask(by, about)
          : ask.kind === "money_give_back"
            ? desk.two.asks.give_back.ask(by, about, amount)
            : ask.kind === "money_fix"
              ? ask.fix.maker
                ? desk.two.asks.fix.ask(by, about, amount)
                : ask.cents
                  ? desk.two.asks.fix_books.ask(by, amount)
                  : desk.two.asks.settle.ask(by)
              : ask.kind === "money_hold_fake" && ask.held?.pay
                ? desk.hold.creatorAsk(by, about, amount)
                : ask.kind === "money_hold_paid" || ask.kind === "money_hold_fake"
                  ? desk.two.asks[ASK_WORDS[ask.kind]].ask(by, about, amount)
                  : ask.kind === "money_said"
                    ? desk.two.asks.coinflow_said.ask(by, about, amount)
                    : ask.kind === "money_cash_out"
                      ? desk.two.asks.cash_out.ask(by, amount)
                      : ask.kind === "money_way"
                        ? desk.two.asks.way.ask(by)
                        : ask.kind === "money_payday"
                          ? desk.two.asks.payday.ask(by, amount, ask.n)
                          : ask.kind === "money_final"
                            ? desk.two.asks.month.ask(by, monthOf(ask.month + "-15", locale))
                            : { ...w.asks, ...desk.two.asks }[ask.kind].ask(by);
  });
  /** Whose account a yes closes, and why, said again on the card that does it. */
  const about = $derived(
    ask.kind === "ban"
      ? {
          title: words.standing.banning(ask.about.name ?? words.shell.left),
          lines: [
            (ask.mine ? w.mine : w.by(ask.by ?? words.shell.left)) + " · " + words.standing.reasons[ask.reason],
            w.reason(ask.why, ask.mine),
          ],
        }
      : { title: words.shell.sure, lines: [title] },
  );
  // An ask whose yes takes the numbers is about money, and nobody made a first call about that.
  const seat = $derived(
    { second: w.second, alone: w.solo, own: w.own, first: ask.code ? desk.two.notAlone : w.first, job: w.notYours }[
      ask.seat
    ],
  );
  const card = $derived({
    yes: { title: about.title, line: k.does, go: k.yes },
    no: { title: w.whyNo, line: "", go: k.no },
    "take-back": { title: words.shell.sure, line: words.shell.inRecord, go: w.takeBack },
  });

  function close() {
    const was = answer;
    answer = undefined;
    typed = says = code = "";
    problem = undefined;
    void tick().then(() =>
      giveFocus(tile?.querySelector<HTMLElement>(`[data-answer=${was}]`), { preventScroll: true }),
    );
  }
  async function press() {
    if (saving || !answer || (numbers && code.length < 6)) return;
    if (answer === "no" && !typed.trim()) {
      says = words.shell.noWhy;
      return;
    }
    const done = answer,
      about = ask,
      money = about.kind.startsWith("money_"),
      answered = onanswered;
    saving = true;
    const {
      now: standing,
      refund,
      code: no,
      says: why = "",
      late,
    } = await sendAsk(
      about.id,
      done === "no"
        ? { do: done, why: typed.trim() }
        : numbers
          ? {
              do: done,
              code,
              ...(about.kind === "money_payday" && { list: { count: about.n, cents: about.cents, hash: about.hash } }),
            }
          : { do: done },
      words,
      money ? MONEY_WAIT_MS : undefined,
    );
    const over = late && money ? await onlate?.(about) : null;
    saving = false;
    if (over) {
      answer = undefined;
      asking = false;
      answered({ ask: about, standing: null, said: over, done });
      return;
    }
    problem = no;
    if (no) code = "";
    says = why;
    // No answer, or one to try again. Any other refusal is how things are now, so the page is read again.
    if (standing === undefined) return;
    answer = undefined;
    typed = says = code = "";
    // The page takes this away with the ask, before the effect above could say the card has gone.
    asking = false;
    onanswered({
      ask: about,
      standing,
      refund,
      done: why ? null : done,
      said:
        why ||
        {
          yes:
            about.kind === "refund"
              ? words.refund.done(dollars(about.cents, locale))
              : about.kind === "ai_limit"
                ? words.ai.limit.saved
                : about.kind === "ban"
                  ? words.standing.banned
                  : about.kind === "money_give_back"
                    ? desk.disputes.giving
                    : about.kind === "money_fix"
                      ? about.fix.maker
                        ? desk.fix.done(monthOf(about.fix.month + "-15", locale))
                        : desk.fix.booksDone
                      : about.kind === "money_said"
                        ? desk.payday.lost.done
                        : about.kind === "money_cash_out"
                          ? desk.cashOut.sent(dollars(about.cents, locale))
                          : about.kind === "money_way"
                            ? desk.cashOut.where.saved
                            : about.kind === "money_hold_paid"
                              ? desk.hold.paid
                              : about.kind === "money_hold_fake"
                                ? about.held?.pay
                                  ? desk.hold.creatorDone
                                  : desk.hold.faked
                                : about.kind === "money_payday"
                                  ? desk.payday.approved(dayOf(about.day, locale))
                                  : about.kind === "money_final"
                                    ? desk.close.saidYes(monthOf(about.month + "-15", locale))
                                    : words.setUp.isOn(switchWords(words, desk)[about.kind].title),
          no: w.refused,
          "take-back": w.takenBack,
        }[done],
    });
  }
</script>

{#snippet wrote()}
  {#if ask.kind === "money_said"}
    {@const says = saidWords(ask.said, desk, ask.own)}
    <p><b>{says.title}</b> · {says.line}</p>
    {#if ask.number}<p class="hint number">{desk.payday.lost.gave(ask.number)}</p>{/if}
    {#each againstSaid(ask.said, ask, desk) as line (line)}<p class="number" data-against>{line}</p>{/each}
  {:else if ask.kind === "money_cash_out" && ask.way}<p data-to>{placeWords(ask.way, desk)}</p>
  {:else if ask.kind === "money_way"}
    <p class="number" data-to>
      {ask.address ? desk.cashOut.place(placeWords(ask.way, desk), ask.address) : placeWords(ask.way, desk)}
    </p>
    {#if ask.address}<p class="hint">{desk.cashOut.where.twice}</p>{/if}
  {/if}
{/snippet}

<div
  bind:this={tile}
  data-ask={ask.id}
  data-state={saving ? "saving" : answer ? "asking" : "rest"}
  inert={blocked || !!answer}
>
  <Tile {title}>
    <p>
      {ask.kind === "refund"
        ? words.refund.reasons[ask.reason] + " · "
        : ask.kind === "ban"
          ? words.standing.reasons[ask.reason] + " · "
          : ""}{waited(ask.at, now, locale)}
    </p>
    <!-- A refund is only ever asked for when they had one lately, and a month only when its check agreed: what that took as known is what both people have to see. -->
    {#if ask.kind === "money_final"}<MonthSeen
        seen={ask.seen}
        books={whole ? ask.books : undefined}
      />{:else if !["money_payday", "money_cash_out", "money_way"].includes(ask.kind) && (ask.kind !== "money_fix" || ask.fix.says !== ask.why)}<p>
        {ask.kind === "refund" ? words.refund.again : w.reason(ask.why, ask.mine)}
      </p>{/if}
    {#if ask.kind === "money_give_back"}
      {#if ask.losing}<LossLines losing={ask.losing} cents={ask.cents} />{/if}
      {#if whole || linked}<div>
          <Row icon="flag" title={desk.disputes.open} href="/staff/money/disputes/{ask.dispute}" />
        </div>{/if}
    {/if}
    {#if ask.kind === "money_fix"}<FixLines fix={ask.fix} />{/if}
    {@render wrote()}
    {#if ask.kind === "money_said" && (whole || linked)}<div>
        <Row
          icon="coin"
          title={desk.payday.lost.open}
          href="/staff/money/{ask.own ? 'cash-out' : 'payday'}?payout={ask.payout}"
        />
      </div>{/if}
    {#if (ask.kind === "money_cash_out" || ask.kind === "money_way") && (whole || linked)}<div>
        <Row icon="bag" title={desk.cashOut.title} href="/staff/money/cash-out" />
      </div>{/if}
    {#if ask.kind === "money_payday" && (whole || linked)}<div>
        <Row icon="coin" title={desk.payday.title(dayOf(ask.day, locale))} href="/staff/money/payday" />
      </div>{/if}
    {#if ask.kind === "money_hold_paid" || ask.kind === "money_hold_fake"}
      {#if ask.held}
        {@const { studio, month, note, pay, says, accounts, own, stays, plays, moved } = ask.held}
        {#if pay}
          <p>{desk.hold.source(pay.source ?? words.shell.left)}</p>
          {#if pay.studioFirst}<p>{desk.hold.studioFirst}</p>{/if}
        {/if}
        <p>{studio ?? words.shell.left} · {monthOf(month + "-15", locale)}</p>
        {#if note}<p>{desk.hold.noted(note)}</p>{/if}
        <p class="hint">{desk.hold.reads(reasons[says])}</p>
        {#if own}<p>{desk.hold.own}</p>{:else}<HeldAccounts {accounts} {pay} />{/if}
        {#if moved}<p>{desk.two.moved}</p>{:else if stays && ask.kind === "money_hold_paid"}<p>
            {desk.hold.stays(dollars(stays, locale))}
          </p>{/if}
        {#if plays}<div><Row icon="search" title={desk.plays.open} href={plays} /></div>{/if}
      {/if}
      {#if whole || linked}<div><Row icon="lock" title={desk.hold.title} href="/staff/money-held" /></div>{/if}
    {/if}
    <p class="hint">{seat}</p>
    {#if linked && ask.about.id}<div>
        <Row icon="you" title={words.safety.open} href={accountAddress(ask.about.id)} />
      </div>{/if}
    {#if decides}
      <!-- Nobody can say yes to a hold that moved since: it has to be asked again. -->
      {#if !(ask.kind === "money_hold_paid" && ask.held?.moved) && !((ask.kind === "money_hold_paid" || ask.kind === "money_hold_fake") && ask.held?.pay?.studioFirst)}<Button
          wide
          variant={strong}
          data-answer="yes"
          onclick={() => (answer = "yes")}
        >
          {k.yes}
        </Button>{/if}
      {#if !ask.mine}<Button wide variant="quiet" data-answer="no" onclick={() => (answer = "no")}>{k.no}</Button>{/if}
    {/if}
    {#if ask.mine}<Button wide variant="quiet" data-answer="take-back" onclick={() => (answer = "take-back")}>
        {w.takeBack}
      </Button>{/if}
  </Tile>
</div>
{#if answer}
  <Card
    open
    scrolls
    beside
    look="solid"
    title={card[answer].title}
    busy={saving}
    holdsWords={!!typed.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    {#each answer === "yes" ? about.lines : [title] as line (line)}<p>{line}</p>{/each}
    {#if card[answer].line}<p>{card[answer].line}</p>{/if}
    {#if answer === "yes" && ask.kind === "money_give_back" && ask.losing}<LossLines
        losing={ask.losing}
        cents={ask.cents}
      />{/if}
    {#if answer === "yes"}{@render wrote()}{/if}
    {#if answer === "yes" && ask.kind === "money_fix"}<FixLines fix={ask.fix} waits={false} />{/if}
    {#if answer === "no"}
      <TextArea
        label={w.sayWhy}
        hint={ask.kind.startsWith("money_") ? desk.hold.noNames : undefined}
        most={ASK_WHY_LONGEST}
        disabled={saving}
        bind:value={typed}
        oninput={() => (says = "")}
      />
    {/if}
    {#if numbers}<CodeBox bind:value={code} {problem} busy={saving} />{/if}
    {#snippet actions()}
      {#if answer === "yes"}<p class="hint">{seat}</p>{:else if answer === "no"}<p class="hint">
          {words.shell.inRecord}
        </p>{/if}
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        variant={answer === "yes" ? strong : "main"}
        state={saving ? "busy" : numbers && code.length < 6 ? "disabled" : "rest"}
        busyWord={words.shell.saving}
        onclick={press}
      >
        {card[answer!].go}
      </Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .number {
    overflow-wrap: anywhere;
  }
  b {
    font-weight: var(--weight-strong);
  }
</style>
