<!-- Puts a mistake right (staff.html #mclose: "Found something later? Add a fix line"). The mockup has that line and no form, so this is the form: a maker's
     next statement or Ruken's own books, how much and which way, and why. It says all that it does before the numbers, and it takes two people.
     Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import ListPick from "../../../lib/ui/ListPick.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import AskCard from "../AskCard.svelte";
  import { centsIn } from "../rooms/ai.browser.ts";
  import { ASK_WHY_LONGEST, type AskRow, type CodeProblem } from "../rooms/asks.browser.ts";
  import { handleIn } from "../rooms/find.browser.ts";
  import { fixWords, oddWords, sendFix, type FixBody, type FixLook, type FixView } from "../rooms/fixes.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dollars, monthOf } from "../views.ts";
  import CodeBox from "./CodeBox.svelte";
  import FixLines from "./FixLines.svelte";

  type Press = "look" | "ask";
  /** For the catalogue. */
  interface Sample {
    form?: Partial<typeof blank>;
    look?: FixLook;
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
    view: FixView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.fix,
    start = untrack(() => sample);
  /** What is typed. `odd` is `none` for something that isn't on the list, and `way` is `more` when the maker gets money or Coinflow holds more. */
  const blank = { against: "", odd: "none", studio: "", about: "", way: "", amount: "", why: "" };
  let form = $state({ ...blank, ...start?.form }),
    look = $state.raw(start?.look),
    code = $state(start?.code ?? ""),
    problem = $state(start?.problem);
  let saving = $state(start?.saving),
    says = $state(start?.says ?? ""),
    answering = $state<string>(),
    language = $state(false);
  let toast = $state({ message: "", bad: false }),
    top: HTMLElement;
  const maker = $derived(form.against === "maker"),
    named = (month: string) => monthOf(month + "-15", locale);
  const where = $derived([
    { value: "maker", title: w.maker, line: view.months.length ? w.makerLine : w.noMonth, off: !view.months.length },
    { value: "books", title: w.books, line: w.booksLine },
  ]);
  const ways = $derived(
    maker
      ? [
          { value: "more", title: w.give },
          { value: "less", title: w.take },
        ]
      : [
          { value: "more", title: w.more },
          { value: "less", title: w.less },
        ],
  );
  const odd = $derived([
      ...view.odd.map(one => {
        const { what, why } = oddWords(one, desk);
        return { value: one.id, title: `${what} · ${dollars(one.cents, locale)}`, line: why };
      }),
      { value: "none", title: w.none },
    ]),
    settles = $derived(view.odd.some(({ id }) => id === form.odd));

  /** What was typed, or why it can't be sent yet. */
  function typed(): FixBody | string {
    const amount = centsIn(form.amount),
      why = form.why.trim(),
      studio = handleIn(form.studio);
    if (!form.against) return w.wrong.where;
    if (maker && !studio) return w.wrong.studio;
    if (maker && !form.about) return w.wrong.month;
    if (amount === null || (!amount && (maker || !settles))) return w.wrong.amount;
    if (amount && !form.way) return w.wrong.way;
    if (!why) return w.wrong.why;
    const rest = { cents: amount && form.way === "less" ? -amount : amount, why, ...(settles && { odd: form.odd }) };
    return maker ? { against: "maker", studio, about: form.about, ...rest } : { against: "books", ...rest };
  }
  async function next() {
    if (saving) return;
    const body = typed();
    if (typeof body === "string") {
      says = body;
      return;
    }
    [saving, says, toast] = ["look", "", { message: "", bad: false }];
    const answer = await sendFix<FixLook>({ ...body, look: true }, words);
    saving = undefined;
    look = answer.now;
    if (!answer.now) says = answer.says ?? words.failed;
  }
  function close() {
    [look, code, problem, says] = [undefined, "", undefined, ""];
    void tick().then(() => giveFocus(top?.querySelector<HTMLElement>("[data-next]") ?? top, { preventScroll: true }));
  }
  async function ask() {
    const body = typed();
    if (saving || !look || code.length < 6 || typeof body === "string") return;
    const { alone, fix } = look,
      { last } = view;
    [saving, says] = ["ask", ""];
    const answer = await sendFix<{ done: boolean }>({ ...body, code, alone, last }, words);
    if (answer.code) {
      [saving, code, problem] = [undefined, "", answer.code];
      return;
    }
    await onagain();
    await tick();
    // With no answer it may have been kept all the same, and then it is the newest: one that waits, or one of somebody alone, whom nobody else can have come before.
    const kept =
        answer.late && view.last !== last && (alone || view.asks.some(({ id, mine }) => mine && id === view.last)),
      done = answer.now?.done ?? !view.asks.some(({ id }) => id === view.last);
    [saving, code] = [undefined, ""];
    if (!answer.now && !kept) {
      // It was asked on what the card said, and that can be another thing now, so they look again first. What they typed stays.
      close();
      says = answer.says ?? words.failed;
      return;
    }
    [look, problem] = [undefined, undefined];
    form = { ...blank };
    toast = { message: !done ? w.asked : fix.maker ? w.done(named(fix.month)) : w.booksDone, bad: false };
    await tick();
    giveFocus(top, { preventScroll: true });
  }
  /** Looks at the asks again when no answer to one came. */
  async function late({ id }: AskRow) {
    await onagain();
    await tick();
    return view.asks.some(one => one.id === id) ? null : desk.two.late;
  }
</script>

<StaffPage
  {onback}
  title={w.title}
  over={desk.title}
  room="money"
  back="/staff/money"
  phase={saving ? "saving" : look || answering ? "asking" : "ready"}
  blocked={!!look}
>
  <div class="tiles" tabindex="-1" bind:this={top}>
    <p>{w.line}</p>
    {#each view.asks as one (one.id)}
      <AskCard
        ask={one}
        now={view.now}
        blocked={(!!answering && answering !== one.id) || !!saving}
        bind:asking={
          () => answering === one.id,
          on => {
            if (on) answering = one.id;
            else if (answering === one.id) answering = undefined;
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
    {/each}
    {#if view.odd.length || !view.sure}
      <Tile title={desk.ruken.odd.title}>
        <p>{desk.ruken.odd.line}</p>
        {#if view.can && !view.early}
          {#if view.odd.length}<p>{w.settles}</p>
            <div inert={!!saving}><ChoiceList label={w.settles} choices={odd} bind:value={form.odd} /></div>{/if}
        {:else}
          <ul>
            {#each view.odd as one (one.id)}{@const { what, why } = oddWords(one, desk)}
              <li>{what} · {dollars(one.cents, locale)}<br /><small>{why}</small></li>{/each}
          </ul>
        {/if}
        {#if !view.sure}<p class="hint">{desk.disputes.notSure}</p>{/if}
      </Tile>
    {/if}
    {#if view.early}<p>{w.wrong.early}</p>
    {:else if view.can}
      <Tile title={w.where}>
        <div class="form" inert={!!saving}>
          <ChoiceList
            label={w.where}
            choices={where}
            bind:value={
              () => form.against,
              value => {
                form.against = value;
                form.way = says = "";
              }
            }
          />
          {#if form.against}
            {#if maker}
              <TextField
                label={w.studio}
                hint={w.studioHint}
                inputmode="url"
                autocomplete="off"
                bind:value={form.studio}
                oninput={() => (says = "")}
              />
              <div class="ask">
                <b>{w.month}</b><ListPick
                  label={w.month}
                  choices={view.months.map(value => ({ value, label: named(value) }))}
                  bind:value={form.about}
                  onpick={() => (says = "")}
                />
              </div>
            {/if}
            <div class="ask">
              <b>{w.way}</b><ChoiceList
                label={w.way}
                choices={ways}
                bind:value={
                  () => form.way,
                  value => {
                    form.way = value;
                    says = "";
                  }
                }
              />
            </div>
            <TextField
              label={w.amount}
              hint={!maker && settles ? w.zero : undefined}
              inputmode="decimal"
              autocomplete="off"
              bind:value={form.amount}
              oninput={() => (says = "")}
            />
            <TextArea
              label={w.why}
              hint={maker ? `${w.reads} ${desk.hold.noNames}` : desk.hold.noNames}
              most={ASK_WHY_LONGEST}
              bind:value={form.why}
              oninput={() => (says = "")}
            />
          {/if}
        </div>
        {#if says && !look}<FieldError text={says} />{/if}
        <Button
          wide
          data-next
          state={saving === "look" ? "busy" : saving ? "disabled" : "rest"}
          busyWord={words.shell.loading}
          onclick={next}
        >
          {w.next}
        </Button>
      </Tile>
    {/if}
  </div>
</StaffPage>
{#if look}
  {@const { fix, alone } = look}{@const k = fixWords(fix, desk, locale)}
  <Card
    open
    scrolls
    look="solid"
    title={w.title}
    busy={saving === "ask"}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{k.does}</p>
    <FixLines {fix} waits={!alone} />
    <p>{alone ? desk.two.alone : desk.two.needs}</p>
    <CodeBox bind:value={code} {problem} busy={saving === "ask"} />
    {#snippet actions()}
      <p class="hint">{words.shell.inRecord}</p>
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        state={saving ? "busy" : code.length < 6 ? "disabled" : "rest"}
        busyWord={words.shell.saving}
        onclick={ask}
      >
        {alone ? k.yes : w.go}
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
  .tiles,
  .form {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .ask {
    display: grid;
    gap: var(--space-2);
  }
  .tiles:focus {
    outline: none;
  }
  p,
  ul {
    margin: 0;
  }
  ul {
    display: grid;
    padding: 0;
    list-style: none;
  }
  li {
    padding: var(--space-2) 0;
    border-top: var(--thin-line) solid var(--wash);
    overflow-wrap: anywhere;
  }
  b {
    font-weight: var(--weight-strong);
  }
  small,
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
