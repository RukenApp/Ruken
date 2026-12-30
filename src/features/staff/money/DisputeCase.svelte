<!-- One dispute (staff.html #disputes .dsent, .won, .lost and #giveq): what the bank says, what we know, and the answer. Fighting it is one person's
     press. Giving it back takes two, and says first where the money comes from. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Row from "../../../lib/ui/Row.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import AskCard from "../AskCard.svelte";
  import { ASK_WHY_LONGEST, type AskRow, type CodeProblem } from "../rooms/asks.browser.ts";
  import { answerBank, FIGHT_LONGEST, type DisputeView } from "../rooms/disputes.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, lasted } from "../views.ts";
  import CodeBox from "./CodeBox.svelte";
  import LossLines from "./LossLines.svelte";

  type Press = "fight" | "give";
  /** For the catalogue. */
  interface Sample {
    typed?: string;
    asking?: boolean;
    why?: string;
    code?: string;
    problem?: CodeProblem;
    saving?: Press;
    says?: string;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: DisputeView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.disputes,
    start = untrack(() => sample);
  let shown = $derived(view),
    typed = $state(start?.typed ?? ""),
    asking = $state(!!start?.asking),
    why = $state(start?.why ?? ""),
    code = $state(start?.code ?? ""),
    problem = $state(start?.problem);
  let saving = $state(start?.saving),
    says = $state(start?.says ?? ""),
    answering = $state(false),
    language = $state(false);
  let toast = $state({ message: "", bad: false }),
    top: HTMLElement;
  const money = (cents: number) => dollars(cents, locale),
    day = (at: string) => dayOf(at, locale);
  const name = $derived(shown.name ?? words.shell.left),
    amount = $derived(money(shown.cents)),
    open = $derived(shown.state === "open");
  const title = $derived(w.one(name, amount, shown.thing ?? w.membership));
  const know = $derived(
    [
      shown.thing ? w.bought(day(shown.paidAt)) : w.paid(day(shown.paidAt)),
      shown.played === null ? w.noPlays : shown.played ? w.played(lasted(shown.played, locale)) : w.notPlayed,
    ].join(" · "),
  );
  const stands = $derived(
    shown.state === "answered"
      ? shown.answer === "give_back"
        ? w.giving
        : shown.answer
          ? w.states.answered
          : w.elsewhere
      : open
        ? w.by(day(shown.by))
        : w.states[shown.state],
  );

  function close() {
    [asking, why, code, problem, says] = [false, "", "", undefined, ""];
    void tick().then(() => giveFocus(top?.querySelector<HTMLElement>("[data-give]") ?? top, { preventScroll: true }));
  }
  async function press(what: Press) {
    if (saving || (what === "give" && code.length < 6)) return;
    const told = (what === "fight" ? typed : why).trim();
    if (!told) {
      says = what === "fight" ? w.empty : w.noWhy;
      return;
    }
    [saving, says, toast] = [what, "", { message: "", bad: false }];
    const { alone, id } = shown,
      answer = await answerBank(
        id,
        what === "fight" ? { fight: told } : { giveBack: true, why: told, code, alone },
        words,
      );
    if (answer.code) {
      [saving, code, problem] = [undefined, "", answer.code];
      return;
    }
    if (answer.now) shown = answer.now;
    else {
      await onagain();
      await tick();
    }
    // With no answer it may have been kept all the same, and then the page shows it.
    const kept =
      !answer.now &&
      !!answer.late &&
      (what === "fight" ? shown.answer === "fight" : !!shown.ask || shown.answer === "give_back");
    saving = undefined;
    says = kept ? "" : (answer.says ?? "");
    // One that can still be sent stays in its box.
    if (says && open && !shown.ask) return;
    [asking, typed, why, code, problem] = [false, "", "", "", undefined];
    if (!says) toast = { message: what === "fight" ? w.sent : shown.ask ? desk.two.waiting : w.giving, bad: false };
    await tick();
    giveFocus(top, { preventScroll: true });
  }
  /** Looks at the dispute again when no answer to its ask came. */
  async function late(ask: AskRow) {
    await onagain();
    await tick();
    return shown.ask?.id === ask.id ? null : desk.two.late;
  }
</script>

<StaffPage
  {onback}
  {title}
  tab={w.title}
  over={w.title}
  room="money"
  back="/staff/money/disputes"
  phase={saving ? "saving" : asking || answering ? "asking" : "ready"}
  blocked={asking}
>
  <div class="tiles" tabindex="-1" bind:this={top}>
    <p data-dispute={shown.state}>{stands}</p>
    <Tile title={w.says}><p class="said">“{shown.reason}”</p></Tile>
    <Tile title={w.know}>
      {#if shown.game}<p>{shown.game}</p>{/if}
      <p>{know}</p>
      {#if shown.played !== null}<p class="hint">{w.today}</p>{/if}
      <div><Row icon="card" title={w.payment} href="/staff/money/payments/{shown.payment}" /></div>
    </Tile>
    {#if shown.answered?.words}
      <Tile title={w.answer}>
        <p class="said">{shown.answered.words}</p>
        <p class="hint">{w.sentBy(shown.answered.who ?? words.shell.left, day(shown.answered.at))}</p>
      </Tile>
    {/if}
    {#if !open}
      <Tile title={w.states[shown.state]}>
        {#if shown.turned}<p>{w.turned}</p>{/if}
        {#if shown.state === "won"}<p>{w.won}</p>{:else if shown.state === "lost"}<p>{w.lost(name, amount)}</p>{/if}
        {#if shown.losing}<LossLines losing={shown.losing} cents={shown.cents} lost={shown.state === "lost"} />{/if}
        {#if shown.fee}<p class="hint">{w.fee(money(shown.fee))}</p>{/if}
      </Tile>
    {/if}
    {#if shown.ask}
      <AskCard
        ask={shown.ask}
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
    {:else if open && shown.can}
      <Tile title={w.answer}>
        {#if shown.own}<p>{w.yours}</p>{:else}
          <TextArea
            label={w.answer}
            hint={w.hint}
            most={FIGHT_LONGEST}
            disabled={!!saving}
            bind:value={typed}
            oninput={() => (says = "")}
          />
          {#if says && !asking}<FieldError text={says} />{/if}
          <Button
            wide
            state={saving === "fight" ? "busy" : saving ? "disabled" : "rest"}
            busyWord={words.shell.saving}
            onclick={() => press("fight")}
          >
            {w.send}
          </Button>
        {/if}
        <Button
          wide
          variant="quiet"
          data-give
          state={saving ? "disabled" : "rest"}
          onclick={() => {
            asking = true;
            says = "";
          }}
        >
          {w.give}
        </Button>
      </Tile>
    {/if}
    {#if says && !asking && !(open && shown.can && !shown.own && !shown.ask)}<FieldError text={says} />{/if}
  </div>
</StaffPage>
{#if asking}
  <Card
    open
    scrolls
    look="solid"
    title={w.giveAsk(name, amount)}
    busy={saving === "give"}
    holdsWords={!!why.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>
      {w.giveLine(name, amount)}{#if !shown.thing}{" " + w.ends}{/if}
    </p>
    {#if shown.losing}<LossLines losing={shown.losing} cents={shown.cents} />{/if}
    <p>{shown.alone ? desk.two.alone : desk.two.needs}</p>
    <TextArea
      label={w.giveWhy}
      hint={desk.hold.noNames}
      most={ASK_WHY_LONGEST}
      disabled={!!saving}
      bind:value={why}
      oninput={() => (says = "")}
    />
    <CodeBox bind:value={code} {problem} busy={saving === "give"} />
    {#snippet actions()}
      <p class="hint">{words.shell.inRecord}</p>
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        state={saving ? "busy" : code.length < 6 ? "disabled" : "rest"}
        busyWord={words.shell.saving}
        onclick={() => press("give")}
      >
        {shown.alone ? desk.two.asks.give_back.yes : desk.two.askYes}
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
