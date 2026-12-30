<!-- One payout nobody can explain, in Payday or in Cash out: that Coinflow is being asked about it, Ask Coinflow again, and what it answered, which two people enter. No mockup draws it. It follows the
     tiles and the one card of staff.html #payrun. Reference: Xbox order history, where one order that waits says plainly what is known. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import AskCard from "../AskCard.svelte";
  import { ASK_WHY_LONGEST, type AskRow, type CodeProblem, type CoinflowSays } from "../rooms/asks.browser.ts";
  import { againstSaid, saidWords, sendPayout, type LostPay } from "../rooms/lost-pay.browser.ts";
  import { failedWhy } from "../rooms/payday.browser.ts";
  import { dayOf, dollars } from "../views.ts";
  import CodeBox from "./CodeBox.svelte";

  /** For the catalogue. */
  export interface LostSample {
    asking?: boolean;
    said?: CoinflowSays;
    number?: string;
    why?: string;
    code?: string;
    problem?: CodeProblem;
    says?: string;
    saving?: "look" | "ask";
    changed?: boolean;
  }
  let {
    pay,
    now,
    can,
    blocked,
    busy = $bindable(false),
    sample,
    onpressed,
    onagain,
  }: {
    pay: LostPay;
    now: number;
    /** Whether this person moves money. */ can: boolean;
    /** Something else on the page is open. */ blocked: boolean;
    /** A card of this one is open, or it is sending. */ busy?: boolean;
    sample?: LostSample;
    /** After a press that has an answer: the payout as it is now, and what to say. */ onpressed: (after: {
      pay?: LostPay | null;
      said: string;
      bad: boolean;
    }) => Promise<void>;
    /** Reads the page again. */ onagain: () => Promise<void>;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.payday.lost,
    start = untrack(() => sample);
  let asking = $state(!!start?.asking),
    said = $state<string>(start?.said ?? ""),
    number = $state(start?.number ?? ""),
    why = $state(start?.why ?? ""),
    code = $state(start?.code ?? ""),
    problem = $state(start?.problem);
  let saving = $state(start?.saving),
    says = $state(start?.says ?? ""),
    changed = $state(!!start?.changed),
    answering = $state(false),
    language = $state(false),
    tile: HTMLElement;
  $effect.pre(() => {
    busy = asking || answering || !!saving;
  });
  const stands = $derived(changed ? "changed" : pay.state),
    open = $derived(pay.state === "asking-coinflow" || pay.state === "asked");
  const ended = $derived(
    pay.state === "not-sent"
      ? {
          title: pay.reason === "not-sent" ? w.never : failedWhy({ state: "failed", reason: pay.reason }, desk),
          line: pay.own ? w.own.never : w.neverLine,
        }
      : saidWords(pay.state === "came-back" ? "came_back" : "arrived", desk, pay.own),
  );
  const choices = $derived(pay.can.map(one => ({ value: one, ...saidWords(one, desk, pay.own) }))),
    needsNumber = $derived(!!said && (said !== "not_sent" || pay.held));

  function openCard() {
    [asking, says] = [true, ""];
    // With one answer left there is nothing to pick.
    if (pay.can.length === 1) said = pay.can[0]!;
  }
  function close() {
    [asking, said, number, why, code, problem, says] = [false, "", "", "", "", undefined, ""];
    void tick().then(() =>
      giveFocus(tile?.querySelector<HTMLElement>("[data-press=said]") ?? tile, { preventScroll: true }),
    );
  }
  async function look() {
    if (saving) return;
    [saving, says, changed] = ["look", "", false];
    const { now: answer, pay: is, says: no = "" } = await sendPayout(pay.id, { look: true }, words);
    saving = undefined;
    says = no;
    if (answer || is) await onpressed({ pay: answer?.pay ?? is, said: answer?.same ? w.same : "", bad: false });
    await tick();
    giveFocus(tile, { preventScroll: true });
  }
  async function enter() {
    const wrote = why.trim(),
      reference = number.trim();
    if (saving || !said || code.length < 6) return;
    if ((needsNumber && !reference) || !wrote) {
      says = needsNumber && !reference ? w.noNumber : words.shell.noWhy;
      return;
    }
    const { alone, state: was, search } = pay;
    [saving, says, changed] = ["ask", "", false];
    const {
      now: answer,
      pay: is,
      says: no = "",
      code: wrong,
      late,
    } = await sendPayout(
      pay.id,
      { coinflowSays: said, reference: needsNumber ? reference : null, why: wrote, code, alone, search },
      words,
    );
    if (wrong) {
      [saving, code, problem] = [undefined, "", wrong];
      return;
    }
    if (late) {
      await onagain();
      await tick();
    }
    saving = undefined;
    // With no answer it may have been kept all the same, and then the page shows it.
    const kept = !!late && (alone ? pay.state !== was : !!pay.ask?.mine);
    if (!answer && !kept) {
      const [ends, moved] = [no === w.changed, !!is && !is.can.length];
      // A number to check, or one to send again, keeps what they typed. When the payout itself is another one now, there is nothing to send.
      if (ends || moved) close();
      else code = "";
      [changed, says] = [ends, ends ? "" : no];
      if (is) await onpressed({ pay: is, said: "", bad: true });
      return;
    }
    close();
    await onpressed({ pay: answer?.pay, said: (answer ? answer.done : alone) ? w.done : w.asked, bad: false });
  }
  /** Looks at the payout again when no answer to its ask came. */
  async function late({ id }: AskRow) {
    await onagain();
    await tick();
    return pay.ask?.id === id ? null : desk.two.late;
  }
</script>

<div class="lost" data-payout={stands} data-id={pay.id} tabindex="-1" bind:this={tile}>
  <Tile title={open ? w.title : ended.title}>
    <p>{w.one(pay.name ?? words.shell.left, dollars(pay.cents, locale))}</p>
    <p class="hint">{w.since(dayOf(pay.since, locale))}</p>
    <p>{open ? (pay.own ? w.own.line : w.line) : ended.line}</p>
    {#if !pay.ask}{#each againstSaid("", pay, desk) as line (line)}<p data-against>{line}</p>{/each}{/if}
    {#if changed}<p><b>{w.changed}</b></p>{/if}
    {#if can && open && pay.can.length}<p class="hint">{w.write}</p>{/if}
    {#if says && !asking}<FieldError text={says} />{/if}
    {#if can && !pay.ask}
      <Button
        wide
        variant="quiet"
        data-press="look"
        state={saving === "look" ? "busy" : saving || blocked ? "disabled" : "rest"}
        busyWord={w.asking}
        onclick={look}
      >
        {w.again}
      </Button>
      {#if pay.can.length}<Button
          wide
          variant="quiet"
          data-press="said"
          state={saving || blocked ? "disabled" : "rest"}
          onclick={openCard}
        >
          {w.said}
        </Button>{/if}
    {/if}
  </Tile>
  {#if pay.ask}
    <AskCard
      ask={pay.ask}
      {now}
      blocked={blocked || !!saving}
      bind:asking={answering}
      onlate={late}
      onanswered={async ({ said: told, done }) => {
        changed = told === w.changed;
        await onpressed({ said: changed ? "" : told, bad: !done });
        await tick();
        giveFocus(tile, { preventScroll: true });
      }}
    />
  {/if}
</div>
{#if asking}
  <Card
    open
    scrolls
    look="solid"
    title={w.said}
    busy={saving === "ask"}
    holdsWords={!!(why.trim() || number.trim())}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{w.one(pay.name ?? words.shell.left, dollars(pay.cents, locale))}</p>
    <div inert={!!saving}>
      <ChoiceList
        label={w.said}
        {choices}
        bind:value={
          () => said,
          value => {
            said = value;
            says = "";
          }
        }
      />
    </div>
    {#each againstSaid(said, pay, desk) as line (line)}<p data-against><b>{line}</b></p>{/each}
    {#if needsNumber}<TextField
        label={w.number}
        autocomplete="off"
        disabled={!!saving}
        bind:value={number}
        oninput={() => (says = "")}
      />{/if}
    <TextArea
      label={w.why}
      hint={desk.hold.noNames}
      most={ASK_WHY_LONGEST}
      disabled={!!saving}
      bind:value={why}
      oninput={() => (says = "")}
    />
    <p>{pay.alone ? desk.two.alone : desk.two.needs}</p>
    <CodeBox bind:value={code} {problem} busy={saving === "ask"} />
    {#snippet actions()}
      <p class="hint">{words.shell.inRecord}</p>
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        state={saving ? "busy" : !said || code.length < 6 ? "disabled" : "rest"}
        busyWord={w.asking}
        onclick={enter}
      >
        {pay.alone ? desk.two.asks.coinflow_said.yes : w.go}
      </Button>
      <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={close}>{desk.two.back}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .lost {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .lost:focus {
    outline: none;
  }
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  b {
    font-weight: var(--weight-strong);
  }
</style>
