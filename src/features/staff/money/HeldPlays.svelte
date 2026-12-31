<!-- The plays behind a held share (no approved mockup draws it: spec 2026-12-22 slice 10, gate 5): pick a month, a studio and a game, tick the
     accounts whose plays look fake, and hold what they brought, the whole game's share or the whole month. A row says no name and no id: whose account it is stays behind a why (WhoseIs). What a hold comes to is worked
     out with the sums the server uses. Reference: Xbox Game Pass tiles and rows, and the picking of the reports list. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import Chips from "../../../lib/ui/Chips.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import LoadMore from "../../../lib/ui/LoadMore.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import {
    broughtCents,
    canTick,
    heldCents,
    HOLD_REASONS,
    tickedCents,
    type HoldReason,
  } from "../../money/money.browser.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import PickBox from "../PickBox.svelte";
  import { HOLD_NOTE_LONGEST, MOST_TICKED } from "../rooms/holds.browser.ts";
  import {
    holdIt,
    MORE_ACCOUNTS,
    MOST_ACCOUNTS,
    MOST_GAMES,
    playsQuery,
    type PlaysAccount,
    type PlaysView,
  } from "../rooms/plays.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, hoursOf, monthOf } from "../views.ts";
  import WhoseIs, { type Sample as WhoseSample } from "./WhoseIs.svelte";

  /** The accounts that are ticked, the whole game's share, or all of the studio's month. */
  type What = "ticked" | "game" | "month";
  /** For the catalogue. */
  interface Sample {
    ticked?: string[];
    what?: What;
    reason?: HoldReason;
    note?: string;
    says?: string;
    saving?: boolean;
    /** The account that is pressed, and how its why stands. */ who?: string;
    gate?: WhoseSample;
  }
  let {
    view,
    onback,
    onagain,
    onvisit,
    sample,
  }: {
    view: PlaysView;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    /** Shows this page with another query. */ onvisit: (query: string) => Promise<void>;
    sample?: Sample;
  } = $props();
  const uid = $props.id(),
    here = "/staff/money-held/plays?";
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.plays,
    { reasons } = pickMoneyWords(locale).held,
    start = untrack(() => sample);
  let ticked = $state(start?.ticked ?? []),
    what = $state(start?.what),
    reason = $state<string>(start?.reason ?? ""),
    note = $state(start?.note ?? ""),
    says = $state(start?.says ?? ""),
    saving = $state(!!start?.saving),
    more = $state(false);
  let typed = $state(untrack(() => view.at)),
    language = $state(false),
    toast = $state({ message: "", bad: false }),
    who = $state(start?.who ?? ""),
    asking = $state(false),
    top: HTMLElement;

  const money = (cents: number) => dollars(cents, locale),
    named = (month: string) => monthOf(month + "-15", locale);
  const { studio, game, month, creator } = $derived(view),
    people = $derived(studio?.people ?? []),
    left = $derived(BigInt(game?.left ?? 0));
  const share = $derived({ cents: BigInt(game?.cents ?? 0), weight: BigInt(game?.weight ?? 0) });
  const broughtBy = ({ weight }: PlaysAccount) => Number(broughtCents([BigInt(weight)], share));
  const sumOf = ({ id, weight, held }: PlaysAccount) => ({ userId: id, weight: BigInt(weight), held }),
    free = (one: PlaysAccount) => canTick(sumOf(one), share);
  /** What is ticked and can still be held. Somebody else can hold one while this page is open. */
  const picked = $derived(game?.accounts?.filter(one => ticked.includes(one.id) && free(one)) ?? []),
    brought = $derived(tickedCents(picked.map(sumOf), share).cents);
  /** What each of the three comes to, as the server will work it out. */
  const selected = $derived(creator?.players.filter(p => ticked.includes(p.id)) ?? []);
  const available = (players: { cents: number }[]) =>
    Math.min(
      studio?.owed ?? 0,
      players.reduce((n, p) => n + p.cents, 0),
    );
  const comes = $derived(
    creator
      ? { ticked: available(selected), game: 0, month: available(creator.players) }
      : { ticked: heldCents(left, people, brought), game: heldCents(left, people), month: studio?.owed ?? 0 },
  );
  const maker = $derived(studio?.name ?? words.shell.left),
    title = $derived(game ? (game.name ?? w.game) : "");
  const full = $derived((creator ? selected : picked).length >= MOST_TICKED);
  const list = (at = view.at) => here + playsQuery({ month: month ?? "", at });

  const less = (cents: number) => (left ? desk.hold.most(money(cents)) : desk.hold.already);
  const choices = HOLD_REASONS.map(value => ({ value, title: reasons[value] }));

  const pick = (id: string) => {
    ticked = ticked.includes(id) ? ticked.filter(one => one !== id) : [...ticked, id];
  };
  /** Shows the why in front of whose account it is, or puts it away again. */
  async function whose(id: string) {
    who = who === id ? "" : id;
    await tick();
    if (who) giveFocus(top?.querySelector("[data-whose] button"), { preventScroll: true });
  }
  function open(one: What) {
    [what, says, toast] = [one, "", { message: "", bad: false }];
  }
  function close() {
    const was = what;
    [what, says] = [undefined, ""];
    void tick().then(() =>
      giveFocus(document.querySelector<HTMLElement>(`[data-hold="${was}"]`) ?? top, { preventScroll: true }),
    );
  }
  async function showMore() {
    if (!game || !month) return;
    more = true;
    await onvisit(
      playsQuery({ month, at: view.at, game: game.id, show: (game.accounts?.length ?? 0) + MORE_ACCOUNTS }),
    );
    more = false;
  }
  async function hold() {
    if (saving || !what || !studio || !month) return;
    if (!reason || !note.trim()) {
      says = desk.hold.empty;
      return;
    }
    [saving, says] = [true, ""];
    const owed = studio.owed,
      answer = await holdIt(
        {
          studio: studio.id,
          month,
          reason: reason as HoldReason,
          note: note.trim(),
          owed,
          ...(creator && { creator: creator.id }),
          ...(what !== "month" && game && { game: game.id }),
          ...(what === "ticked" && { people: (creator ? selected : picked).map(({ id }) => id) }),
        },
        words,
      );
    await onagain();
    await tick();
    saving = false;
    // With no answer it may have been held all the same, and then less is owed now.
    const held = answer.cents ?? (answer.late ? owed - (view.studio?.owed ?? owed) : 0);
    if (held <= 0) {
      says = answer.says ?? words.failed;
      return;
    }
    toast = { message: desk.hold.held(money(held), maker), bad: false };
    [what, reason, note, ticked] = [undefined, "", "", []];
    await tick();
    giveFocus(top, { preventScroll: true });
  }
</script>

<StaffPage
  {onback}
  title={game ? w.title(title) : creator ? desk.hold.source(creator.source ?? words.shell.left) : w.pick}
  over={desk.hold.title}
  tab={desk.hold.title}
  room="money_held"
  back={game || creator ? list() : "/staff/money-held"}
  phase={saving ? "saving" : what || asking ? "asking" : month ? "ready" : "empty"}
  blocked={!!what}
>
  <!-- The card with the whys is in this column, so what is around it is kept from the keys one by one. -->
  <div class="plays" tabindex="-1" bind:this={top}>
    {#if !month}
      <EmptyState icon="lock" title={desk.hold.none} line={w.notFinal} />
    {:else if creator && studio}
      <Tile title={maker}>
        <p>{named(month)}</p>
        <p>{desk.hold.players(creator.players.length)} · {desk.hold.most(money(comes.month))}</p>
      </Tile>
      <div class="list">
        {#each creator.players as one (one.id)}
          {@const on = ticked.includes(one.id)}
          <article>
            <PickBox {on} about={uid + one.id} disabled={saving || (full && !on)} onclick={() => pick(one.id)} />
            <div id={uid + one.id}>
              <Row
                title={w.made(dayOf(one.made, locale))}
                line={one.came ? desk.hold.came(dayOf(one.came, locale)) : undefined}
                value={money(one.cents)}
              />
            </div>
          </article>
        {/each}
      </div>
      <div class="bar">
        {#if selected.length}
          <p>{w.ticked(selected.length, money(comes.ticked))}</p>
          <Button wide data-hold="ticked" state={comes.ticked ? "rest" : "disabled"} onclick={() => open("ticked")}>
            {w.hold(money(comes.ticked))}
          </Button>
        {:else}
          <Button wide data-hold="month" state={comes.month ? "rest" : "disabled"} onclick={() => open("month")}>
            {w.hold(money(comes.month))}
          </Button>
        {/if}
      </div>
    {:else if game && studio}
      <p>{[maker, named(month), w.share(money(game.cents))].join(" · ")}</p>
      {#if !game.accounts}
        <p role="alert">{w.differs}</p>
      {:else if !game.accounts.length}
        <p>{w.none}</p>
      {:else}
        <p>{w.line} {w.whose}</p>
        <div class="list">
          {#each game.accounts as one (one.id)}
            {@const can = free(one)}
            {@const on = can && ticked.includes(one.id)}
            <article data-account={one.id} inert={asking}>
              <PickBox
                {on}
                about={uid + one.id}
                disabled={saving || !can || (full && !on)}
                onclick={() => pick(one.id)}
              />
              <div id={uid + one.id}>
                <Row
                  title={w.made(dayOf(one.made, locale))}
                  line={[
                    w.hours(hoursOf(one.seconds)),
                    w.brought(money(broughtBy(one))),
                    ...(can ? [] : [w.held]),
                    ...(one.gone ? [w.gone] : []),
                  ].join(" · ")}
                  onclick={one.gone ? undefined : () => whose(one.id)}
                />
              </div>
            </article>
            {#if who === one.id}
              <WhoseIs
                row={{ studio: studio.id, month, game: game.id, account: one.id }}
                law={view.law}
                sample={start?.gate}
                blocked={saving || !!what || asking}
                bind:asking
              />
            {/if}
          {/each}
        </div>
        {#if game.more && game.accounts.length < MOST_ACCOUNTS}<div inert={asking}>
            <LoadMore now={more ? "loadingMore" : "ready"} onmore={showMore} />
          </div>{/if}
      {/if}
      <div inert={asking}><Row icon="lock" title={w.back} href="/staff/money-held" /></div>
      <div class="bar" inert={asking}>
        {#if picked.length}
          <p role="status">{w.ticked(picked.length, money(Number(brought)))}</p>
          {#if full}<p class="hint">{w.mostTicked(MOST_TICKED)}</p>{/if}
          {#if BigInt(comes.ticked) < brought}<p class="hint">{less(comes.ticked)}</p>{/if}
          <Button wide data-hold="ticked" state={comes.ticked ? "rest" : "disabled"} onclick={() => open("ticked")}>
            {w.hold(money(comes.ticked))}
          </Button>
        {:else if !comes.game}
          <p class="hint">{less(0)}</p>
        {/if}
        <Button
          wide
          variant="quiet"
          data-hold="game"
          state={comes.game ? "rest" : "disabled"}
          onclick={() => open("game")}
        >
          {w.wholeGame}
        </Button>
      </div>
    {:else}
      <Chips
        label={w.month}
        chips={view.months.map(one => ({ value: one, label: named(one) }))}
        value={[month]}
        onpick={one => {
          if (one !== month) void onvisit(playsQuery({ month: one, at: view.at }));
        }}
      />
      <form method="get" action="/staff/money-held/plays">
        <input type="hidden" name="month" value={month} />
        <TextField
          label={w.studio}
          name="at"
          hint={desk.fix.studioHint}
          most={80}
          autocomplete="off"
          error={view.missing && typed === view.at ? desk.fix.wrong.studio : undefined}
          bind:value={typed}
        />
        <Button wide variant="quiet" type="submit">{words.find.search}</Button>
      </form>
      {#if view.own}<p role="alert">{desk.hold.own}</p>
      {:else if view.at && !view.missing}
        <Tile title={maker}>
          {#if studio}
            <p>{desk.hold.whole(named(month), people.length)}</p>
            <Button
              wide
              variant="quiet"
              data-hold="month"
              state={comes.month ? "rest" : "disabled"}
              onclick={() => open("month")}
            >
              {w.hold(money(comes.month))}
            </Button>
          {:else}<p>{w.nothing}</p>{/if}
        </Tile>
      {/if}
      {#if view.creators?.length}
        <Tile title={desk.hold.creators}>
          {#each view.creators as one (one.id)}
            <Row
              title={one.name ?? words.shell.left}
              href={here + playsQuery({ month, at: view.at, creator: one.id })}
            />
          {/each}
        </Tile>
      {/if}
      {#if view.games.length}
        <Tile title={words.find.games}>
          <div>
            {#each view.games as one (one.id)}<Row
                icon="games"
                title={one.name ?? w.game}
                line={one.studio ?? words.shell.left}
                value={money(one.cents)}
                href={here + playsQuery({ month, at: view.at, game: one.id })}
              />{/each}
          </div>
          {#if !view.at && view.games.length === MOST_GAMES}<p class="hint">{w.biggest(MOST_GAMES)}</p>{/if}
        </Tile>
      {/if}
    {/if}
  </div>
</StaffPage>
{#if what && studio && month}
  {@const cents = comes[what]}
  <Card
    open
    scrolls
    look="solid"
    title={desk.hold.ask(maker, money(cents))}
    busy={saving}
    holdsWords={!!note.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>
      {creator
        ? desk.hold.source(creator.source ?? words.shell.left)
        : what === "month"
          ? desk.hold.whole(named(month), people.length)
          : desk.hold.part(named(month), title)}
    </p>
    <p>{desk.hold.safe}{view.two ? " " + desk.hold.safeTwo : ""}</p>
    <section inert={saving}>
      <h3>{desk.hold.why}</h3>
      <ChoiceList
        label={desk.hold.why}
        {choices}
        bind:value={
          () => reason,
          one => {
            reason = one;
            says = "";
          }
        }
      />
    </section>
    <TextArea
      label={desk.hold.note}
      hint={desk.hold.noNames}
      most={HOLD_NOTE_LONGEST}
      disabled={saving}
      bind:value={note}
      oninput={() => (says = "")}
    />
    {#snippet actions()}
      {#if says}<FieldError text={says} />{/if}
      <Button wide state={saving ? "busy" : cents ? "rest" : "disabled"} busyWord={words.shell.saving} onclick={hold}>
        {desk.hold.go}
      </Button>
      <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={close}>{desk.hold.dont}</Button>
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
  .plays,
  form,
  .list {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .plays:focus {
    outline: none;
  }
  .list {
    gap: var(--space-2);
  }
  /* What takes the focus stays clear of the row of buttons at the foot. */
  .plays :global(:is(button, a):not(.bar *)) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) calc(4 * var(--target));
  }
  article {
    display: flex;
    align-items: center;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  article > div {
    flex: 1;
    min-width: 0;
  }
  /* The article is the button's box here, with the box to tick beside it. */
  article :global(.row) {
    background: none;
  }
  .bar {
    position: sticky;
    bottom: 0;
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) 0;
    background: var(--felt);
  }
  /* On a short phone held sideways the buttons would hide the list. */
  @media (max-height: 25rem) {
    .bar {
      position: static;
    }
  }
  p,
  h3 {
    margin: 0;
    overflow-wrap: anywhere;
  }
  h3 {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
