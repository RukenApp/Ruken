<!-- Cash out Ruken's share (staff.html #rcash, .usdc, .all2, .toomuch, .asked, .theirs, .sent, .saidno, .cfail): what is ready and what it is made of, how much and where to, and two people. For the owner it also has
     where the money goes and what is kept back, which the mockup leaves to the Owner room. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Row from "../../../lib/ui/Row.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import AskCard from "../AskCard.svelte";
  import { centsIn, MOST_PAYOUT_CENTS } from "../rooms/ai.browser.ts";
  import { ASK_WHY_LONGEST, placeWords, type AskRow, type CodeProblem } from "../rooms/asks.browser.ts";
  import { pressCashOut, type CashOutView, type PastCashOut } from "../rooms/cash-out.browser.ts";
  import type { LostPay as Lost } from "../rooms/lost-pay.browser.ts";
  import { failedWhy } from "../rooms/payday.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars } from "../views.ts";
  import CodeBox from "./CodeBox.svelte";
  import LostPay from "./LostPay.svelte";

  type Press = "ask" | "stop" | "way" | "keep";
  /** For the catalogue. */
  interface Sample {
    asking?: Exclude<Press, "keep">;
    amount?: string;
    to?: string;
    kind?: string;
    address?: string;
    why?: string;
    code?: string;
    problem?: CodeProblem;
    saving?: Press;
    says?: string;
    of?: Press;
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: CashOutView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.cashOut,
    start = untrack(() => sample);
  const money = (cents: number) => dollars(cents, locale),
    amountIn = (typed: string) => centsIn(typed, MOST_PAYOUT_CENTS),
    typedOf = (cents: number) => (cents / 100).toFixed(2).replace(/\.00$/, "");
  let shown = $derived(view),
    asking = $state(start?.asking),
    code = $state(start?.code ?? ""),
    problem = $state(start?.problem),
    saving = $state(start?.saving);
  /** Why a press was refused, and which one. */
  let says = $state(start?.says ?? ""),
    of = $state<Press>(start?.of ?? "ask"),
    answering = $state(""),
    lostOpen = $state(""),
    looked = $state.raw<Lost[]>([]),
    language = $state(false),
    toast = $state({ message: "", bad: false }),
    top: HTMLElement;
  let amount = $state(start?.amount ?? ""),
    to = $state(start?.to ?? untrack(() => view.places[0]?.id ?? "")),
    kind = $state(start?.kind ?? ""),
    address = $state(start?.address ?? ""),
    why = $state(start?.why ?? "");
  let costs = $derived(typedOf(shown.sum.costs)),
    back = $derived(typedOf(shown.sum.back));

  const newest = $derived(shown.before[0]),
    next = $derived(newest?.state === "next"),
    waits = $derived(!!shown.ask || next);
  /** Another bank or wallet ends a cash-out that waits to go to the one before it, and none that goes to the other kind. */
  const ends = $derived(waits && (shown.ask ?? newest)?.way?.kind === kind);
  /** Where it would go. With one place left there is nothing to pick. */
  const place = $derived(
    shown.places.find(({ id }) => id === to) ?? (shown.places.length === 1 ? shown.places[0] : undefined),
  );
  const sum = $derived([
    { id: "kept", name: w.kept, cents: shown.sum.kept },
    ...(
      [
        ["lost", w.lost],
        ["owing", w.owing],
        ["drawn", w.drawn],
        ["costs", w.costs],
        ["back", w.back],
        ["fees", w.fees],
        ["less", w.under],
      ] as const
    )
      .map(([id, name]) => ({ id, name, cents: -shown.sum[id] }))
      .filter(({ cents }) => cents),
  ]);
  const lost = $derived([...shown.lost, ...looked.filter(({ id }) => !shown.lost.some(one => one.id === id))]);
  const kinds = $derived(
    [
      { value: "bank", title: w.where.bank, line: w.where.bankLine },
      { value: "usdc", title: w.where.wallet },
    ].map(one => ({ ...one, off: shown.ways.some(({ way }) => way.kind === one.value) })),
  );
  const blocked = $derived(!!saving || !!asking || !!answering || !!lostOpen);
  /** What became of the newest one, while there is something to know. */
  const note = ({ state, cents, reason, why }: PastCashOut) =>
    ({
      next: shown.holds ? w.holds[shown.holds] : shown.off ? "" : w.states.next + ".",
      stopped: w.stopped(why ?? ""),
      gone: w.gone(money(cents)),
      paid: "",
      returned: w.returned,
      less: w.notEnough,
      way: w.left,
      failed: `${w.failed} ${failedWhy({ state: "failed", reason: reason === "person" ? "other" : reason }, desk)}`,
    })[state];

  /** How one before stands. The one that goes out next says so only when it will. */
  const standing = ({ state }: PastCashOut) =>
    state !== "next"
      ? w.states[state]
      : shown.holds === "less" || shown.holds === "way"
        ? w.wont
        : shown.holds || shown.off
          ? w.waiting
          : w.states.next;

  /** The amount that was typed, or why it can't be asked for. */
  function typed(): number | string {
    const cents = amountIn(amount);
    return !cents ? w.wrong : cents > shown.sum.ready ? w.only(money(shown.sum.ready)) : place ? cents : w.pick;
  }
  function open(what: Exclude<Press, "keep">) {
    const cents = what === "ask" ? typed() : 0;
    [of, says, code, problem] = [what, typeof cents === "string" ? cents : "", "", undefined];
    if (!says) asking = what;
  }
  function close() {
    const was = asking;
    [asking, code, problem, says, kind, address, why] = [undefined, "", undefined, "", "", "", ""];
    void tick().then(() =>
      giveFocus(top?.querySelector<HTMLElement>(`[data-press=${was}]`) ?? top, { preventScroll: true }),
    );
  }
  /** What a press sends, or why it can't be sent yet. */
  function bodyOf(what: Press): object | string {
    const { alone } = shown;
    if (what === "ask") {
      const cents = typed();
      return typeof cents === "string" ? cents : { cents, way: place!.id, code, alone };
    }
    if (what === "stop") return why.trim() ? { stop: true, why: why.trim() } : words.shell.noWhy;
    if (what === "way")
      return kind === "usdc"
        ? address.trim()
          ? { kind, address: address.trim(), code, alone }
          : w.where.wrong
        : { kind: "bank", code, alone };
    const [costsCents, backCents] = [amountIn(costs), amountIn(back)];
    return costsCents === null || backCents === null ? w.keep.wrong : { costsCents, backCents };
  }
  /** Whether a press that got no answer was kept all the same, by what the page showed before it. */
  function wasKept(what: Press, was: CashOutView, body: object) {
    if (what === "ask") return (!!shown.ask?.mine && !was.ask) || shown.before[0]?.id !== was.before[0]?.id;
    if (what === "stop") return shown.before[0]?.id === was.before[0]?.id && shown.before[0]?.state === "stopped";
    if (what === "way")
      return (
        shown.ways.some(({ id, mine }) => mine && !was.ways.some(one => one.id === id)) ||
        shown.places.some(({ id }) => !was.places.some(one => one.id === id))
      );
    return (
      "costsCents" in body &&
      "backCents" in body &&
      shown.sum.costs === body.costsCents &&
      shown.sum.back === body.backCents
    );
  }
  async function press(what: Press) {
    const body = bodyOf(what);
    if (saving || ((what === "ask" || what === "way") && code.length < 6) || (what === "way" && !kind)) return;
    of = what;
    if (typeof body === "string") {
      says = body;
      return;
    }
    const was = shown,
      cents = "cents" in body ? Number(body.cents) : 0;
    [saving, says, toast] = [what, "", { message: "", bad: false }];
    const answer = await pressCashOut(what, body, words, what === "stop" ? newest?.id : undefined);
    if (answer.code) {
      [saving, code, problem] = [undefined, "", answer.code];
      return;
    }
    const now = answer.now?.view ?? answer.view;
    if (now) shown = now;
    else {
      await onagain();
      await tick();
    }
    const kept = !!answer.now || (!!answer.late && wasKept(what, was, body)),
      done = answer.now?.done ?? !(what === "ask" ? shown.ask : shown.ways.length);
    [saving, code, problem] = [undefined, "", undefined];
    if (!kept) {
      // A wrong address is put right on its card. Anything else is how things are now, which the page shows.
      if (what !== "way" || (answer.view && answer.says !== w.where.wrong)) asking = undefined;
      says = answer.says ?? words.failed;
      return;
    }
    asking = undefined;
    [amount, kind, address, why] = ["", "", "", ""];
    toast = {
      message:
        what === "keep"
          ? w.keep.saved
          : what === "stop"
            ? w.stopDone
            : what === "way"
              ? done
                ? w.where.saved
                : w.where.asked
              : done
                ? w.sent(money(cents))
                : w.asked(money(cents)),
      bad: false,
    };
    await tick();
    giveFocus(top, { preventScroll: true });
  }
  async function pressed({ pay, said, bad }: { pay?: Lost | null; said: string; bad: boolean }) {
    if (pay) looked = [pay, ...looked.filter(({ id }) => id !== pay.id)];
    toast = { message: said, bad };
    await onagain();
  }
  /** Looks at the asks again when no answer to one came. */
  async function late({ id }: AskRow) {
    await onagain();
    await tick();
    return [shown.ask, ...shown.ways].some(one => one?.id === id) ? null : desk.two.late;
  }
</script>

{#snippet ask(one: AskRow)}
  <AskCard
    ask={one}
    now={shown.now}
    blocked={blocked && answering !== one.id}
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
{/snippet}
{#snippet numbers(what: Press)}
  <p>{shown.alone ? desk.two.alone : desk.two.needs}</p>
  <CodeBox bind:value={code} {problem} busy={saving === what} />
{/snippet}
{#snippet buttons(what: Press, go: string, off = false)}
  <p class="hint">{words.shell.inRecord}</p>
  {#if says}<FieldError text={says} />{/if}
  <Button
    wide
    state={saving ? "busy" : off || code.length < 6 ? "disabled" : "rest"}
    busyWord={what === "ask" ? desk.payday.starting : words.shell.saving}
    onclick={() => press(what)}
  >
    {shown.alone ? go : desk.two.askYes}
  </Button>
  <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={close}>{desk.two.back}</Button>
{/snippet}

<StaffPage
  {onback}
  title={w.title}
  over={desk.title}
  room="money"
  back="/staff/money"
  phase={saving ? "saving" : asking || answering || lostOpen ? "asking" : "ready"}
  blocked={!!asking}
>
  <div class="tiles" data-cash-out={shown.ask ? "asked" : (newest?.state ?? "none")} tabindex="-1" bind:this={top}>
    <p>{w.line(money(shown.sum.ready), money(shown.sum.owed))}{shown.alone ? "" : " " + w.two}</p>
    {#if shown.off}<p data-off><b>{desk.payday.off}</b></p>{/if}
    {#if shown.no && !shown.ask}<p class="said" data-no>{w.no(shown.no.by ?? words.shell.left, shown.no.why)}</p>
    {:else if newest && !shown.ask && note(newest)}<p class="said" data-note>{note(newest)}</p>{/if}
    {#if says && of === "stop" && !asking}<FieldError text={says} />{/if}
    {#if next && shown.can}<Button
        wide
        variant="quiet"
        data-press="stop"
        state={blocked ? "disabled" : "rest"}
        onclick={() => open("stop")}
      >
        {w.stop}
      </Button>{/if}
    {#if shown.odd.length}
      <div data-odd>
        <p>{w.odd}</p>
        {#each shown.odd as { id, own } (id)}<Row
            icon="coin"
            title={own ? w.oddCashOut : w.oddPayout}
            href="/staff/money/{own ? 'cash-out' : 'payday'}?payout={id}"
          />{/each}
      </div>
    {/if}
    {#if shown.ask}{@render ask(shown.ask)}{/if}
    {#each shown.ways as one (one.id)}{@render ask(one)}{/each}
    {#each lost as one (one.id)}
      <LostPay
        pay={one}
        now={shown.now}
        can={shown.can}
        blocked={blocked && lostOpen !== one.id}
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
    <Tile title={w.ready}>
      <dl>
        {#each sum as { id, name, cents } (id)}<div data-sum={id}>
            <dt>{name}</dt>
            <dd>{cents < 0 && id !== "kept" ? w.less(money(-cents)) : money(cents)}</dd>
          </div>{/each}
        <div data-sum="ready">
          <dt>{w.ready}</dt>
          <dd>{money(shown.sum.ready)}</dd>
        </div>
      </dl>
      {#if shown.sum.short}<p>{w.short(money(shown.sum.short))}</p>{/if}
      {#if shown.sum.later}<p class="hint">{w.waits(money(shown.sum.later))}</p>{/if}
    </Tile>
    {#if !shown.places.length}<p data-nowhere>{w.where.none}</p>
    {:else if shown.can && !shown.open && shown.sum.ready}
      <Tile title={w.much}>
        <div class="form" inert={!!saving}>
          <TextField
            label={w.much}
            inputmode="decimal"
            autocomplete="off"
            bind:value={amount}
            oninput={() => (says = "")}
          />
          <Button
            wide
            variant="quiet"
            onclick={() => {
              amount = typedOf(shown.sum.ready);
              says = "";
            }}
          >
            {w.all(money(shown.sum.ready))}
          </Button>
          <div class="ask">
            <b>{w.as}</b><ChoiceList
              label={w.as}
              choices={shown.places.map(one => ({
                value: one.id,
                title: one.kind === "bank" ? w.cash : w.usdc,
                line: placeWords(one, desk),
              }))}
              bind:value={
                () => place?.id ?? "",
                value => {
                  to = value;
                  says = "";
                }
              }
            />
          </div>
        </div>
        <p class="hint">{w.fee}</p>
        {#if says && of === "ask" && !asking}<FieldError text={says} />{/if}
        <Button wide data-press="ask" state={blocked ? "disabled" : "rest"} onclick={() => open("ask")}>
          {shown.alone ? desk.two.asks.cash_out.yes : w.go}
        </Button>
      </Tile>
    {:else if says && of === "ask" && !asking}<FieldError text={says} />{/if}
    {#if shown.owner}
      <Tile title={w.where.title}>
        {#each shown.places as one (one.id)}<p>{placeWords(one, desk)}</p>{/each}
        {#if says && of === "way" && !asking}<FieldError text={says} />{/if}
        <Button
          wide
          variant="quiet"
          data-press="way"
          state={blocked || kinds.every(({ off }) => off) ? "disabled" : "rest"}
          onclick={() => open("way")}
        >
          {w.where.change}
        </Button>
      </Tile>
      <Tile title={w.keep.title}>
        <div class="form" inert={!!saving}>
          <TextField
            label={w.keep.costs}
            inputmode="decimal"
            autocomplete="off"
            bind:value={costs}
            oninput={() => (says = "")}
          />
          <TextField
            label={w.keep.back}
            inputmode="decimal"
            autocomplete="off"
            bind:value={back}
            oninput={() => (says = "")}
          />
        </div>
        {#if says && of === "keep"}<FieldError text={says} />{/if}
        <Button
          wide
          variant="quiet"
          data-press="keep"
          state={saving === "keep" ? "busy" : blocked ? "disabled" : "rest"}
          busyWord={words.shell.saving}
          onclick={() => press("keep")}
        >
          {w.keep.save}
        </Button>
      </Tile>
    {:else}<p class="hint">{w.where.only}</p>{/if}
    <Tile title={w.before}>
      {#if shown.before.length}
        <ul>
          {#each shown.before as one (one.id)}
            <li data-was={one.state}>
              <span>{w.one(money(one.cents), one.way?.kind === "usdc" ? w.usdc : w.cash, dayOf(one.at, locale))}</span>
              <small>{[standing(one), one.fee !== null && w.feeWas(money(one.fee))].filter(Boolean).join(" · ")}</small>
              <small>
                {one.alone
                  ? w.byOne(one.yes ?? words.shell.left)
                  : w.by(one.by ?? words.shell.left, one.yes ?? words.shell.left)}
              </small>
            </li>
          {/each}
        </ul>
      {:else}<p>{w.none}</p>{/if}
    </Tile>
  </div>
</StaffPage>
{#if asking === "ask" && place}
  <Card
    open
    scrolls
    look="solid"
    title={desk.two.asks.cash_out.sure(money(amountIn(amount) ?? 0))}
    busy={saving === "ask"}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{placeWords(place, desk)}</p>
    <p>{desk.two.asks.cash_out.does}</p>
    {@render numbers("ask")}
    {#snippet actions()}{@render buttons("ask", desk.two.asks.cash_out.yes)}{/snippet}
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
{:else if asking === "way"}
  <Card
    open
    scrolls
    look="solid"
    title={w.where.title}
    busy={saving === "way"}
    holdsWords={!!address.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <div class="form" inert={!!saving}>
      <ChoiceList
        label={w.where.title}
        choices={kinds}
        bind:value={
          () => kind,
          value => {
            kind = value;
            says = "";
          }
        }
      />
      {#if kind === "usdc"}<TextField
          label={w.where.address}
          hint={w.where.twice}
          autocomplete="off"
          bind:value={address}
          oninput={() => (says = "")}
        />{/if}
    </div>
    {#if ends}<p>{w.where.ends}</p>{/if}
    {@render numbers("way")}
    {#snippet actions()}{@render buttons("way", w.where.yes, !kind)}{/snippet}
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
  [data-sum="ready"] dd,
  b {
    font-weight: var(--weight-strong);
  }
  .said {
    overflow-wrap: anywhere;
  }
</style>
