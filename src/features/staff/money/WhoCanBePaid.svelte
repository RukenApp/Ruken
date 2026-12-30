<!-- Who can be paid (staff.html #canpay, .none, .ready): how many can't be paid yet and why, how many can, whose money is held or stays with someone who left, and
     asking someone whether their new wallet is theirs. Reference: Xbox Game Pass tiles and rows, with its filters on top. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Chips from "../../../lib/ui/Chips.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Row from "../../../lib/ui/Row.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import { accountAddress } from "../rooms/find.browser.ts";
  import { askWallet, askedSaid, WHO_TABS, type WhoRow, type WhoTab, type WhoView } from "../rooms/who-paid.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dollars, monthOf } from "../views.ts";

  let {
    view,
    tab = null,
    onback,
    onagain,
    sample,
  }: {
    view: WhoView;
    /** The list that is open first, from the page's address. */ tab?: string | null;
    onback?: () => void;
    /** Reads the page again. */ onagain: () => Promise<void>;
    /** For the catalogue. */ sample?: { search?: string; saving?: string; says?: string };
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.who,
    start = untrack(() => sample),
    PAGE = 50,
    MANY = 12;
  const isTab = (one: string | null): one is WhoTab => WHO_TABS.some(tab => tab === one);
  let picked = $state<WhoTab>(untrack(() => (isTab(tab) ? tab : "cant"))),
    search = $state(start?.search ?? ""),
    most = $state(PAGE),
    saving = $state(start?.saving ?? ""),
    says = $state(start?.says ?? ""),
    toast = $state(""),
    top: HTMLElement;
  const money = (cents: number) => dollars(cents, locale),
    named = (month: string) => monthOf(month + "-15", locale),
    nameOf = ({ name }: WhoRow) => name ?? w.goneOne;
  const { tabs } = $derived(view),
    all = $derived(tabs[picked]),
    plain = (text: string) => text.trim().toLocaleLowerCase(locale);
  const found = $derived(
      all.length > MANY && plain(search) ? all.filter(({ name }) => name && plain(name).includes(plain(search))) : all,
    ),
    sum = $derived(all.reduce((sum, { cents }) => sum + cents, 0));
  const owed = $derived(tabs.cant.length + tabs.small.length + tabs.ready.length + tabs.gone.length);
  const titleOf = (one: WhoTab) => (one === "small" ? w.tabs.small(money(view.least)) : w.tabs[one]);
  /** One with nobody in it is left out, but for the two that say how it stands and the one that is open. */
  const chips = $derived(
    WHO_TABS.filter(one => tabs[one].length || one === "cant" || one === "ready" || one === picked).map(value => ({
      value,
      label: `${titleOf(value)} · ${tabs[value].length.toLocaleString(locale)}`,
    })),
  );
  const whyOf = ({ why, unchecked }: WhoRow) =>
    picked === "gone" ? w.tabs.gone : why === "check-no" && unchecked ? w.notChecked : w.why[why];

  function pick(next: string) {
    if (isTab(next)) [picked, search, most, says] = [next, "", PAGE, ""];
  }
  async function ask(one: WhoRow) {
    if (saving) return;
    [saving, says, toast] = [one.id, "", ""];
    const answer = await askWallet(one.id, words);
    await onagain();
    await tick();
    // With no answer they may have been asked all the same, and then the page says so.
    const asked =
      !answer.says || (!!answer.late && view.tabs.cant.some(({ id, why }) => id === one.id && why === "confirm"));
    [saving, says, toast] = [
      "",
      asked ? "" : (answer.says ?? ""),
      asked ? askedSaid(nameOf(one), answer.why, desk) : "",
    ];
    await tick();
    giveFocus(top, { preventScroll: true });
  }
</script>

<StaffPage
  {onback}
  title={w.title}
  tab={w.title}
  over={desk.title}
  room="money"
  back="/staff/money"
  phase={saving ? "saving" : view.month ? "ready" : "empty"}
>
  <div class="tiles" data-who={picked} tabindex="-1" bind:this={top}>
    <p>{view.month ? w.line(owed, named(view.month)) : desk.payday.notYet(named(view.next))}</p>
    {#if view.month || tabs.held.length}
      <Chips label={w.title} {chips} value={[picked]} onpick={pick} />
      {#if says}<FieldError text={says} />{/if}
      {#if !all.length}
        {#if picked === "cant" && owed}<Tile title={w.all}><p>{w.allLine}</p></Tile>{:else}<p class="hint">
            {w.nobody}
          </p>{/if}
      {:else}
        {#if picked === "cant"}<p class="hint">{w.waits(all.length, money(sum))}</p>{:else if picked === "gone"}<p
            class="hint"
          >
            {w.gone}
          </p>{/if}
        <Tile title={titleOf(picked)}>
          {#if all.length > MANY}<TextField
              label={w.search}
              clear
              autocomplete="off"
              bind:value={search}
              oninput={() => (most = PAGE)}
            />{/if}
          <ul>
            {#each found.slice(0, most) as one (one.id)}
              <li data-person={one.id}>
                <Row
                  icon={picked === "held" ? "lock" : "you"}
                  title={nameOf(one)}
                  line={picked === "held"
                    ? one.creatorCents
                      ? w.heldCreator(money(one.cents), money(one.creatorCents))
                      : w.heldRow(money(one.cents))
                    : w.row(whyOf(one), money(one.cents))}
                  href={view.opens && one.name && picked !== "gone" ? accountAddress(one.id) : undefined}
                />
                {#if one.not}<p class="hint" data-not={one.not}>{w.not[one.not]}</p>{/if}
                {#if one.ask && picked !== "held"}<Button
                    variant="quiet"
                    state={saving === one.id ? "busy" : saving ? "disabled" : "rest"}
                    busyWord={words.shell.saving}
                    onclick={() => ask(one)}
                  >
                    {w.confirm}
                  </Button>{/if}
              </li>
            {:else}<li class="hint">{w.nobody}</li>{/each}
          </ul>
          {#if found.length > most}<Button wide variant="quiet" onclick={() => (most += PAGE)}>
              {desk.payday.more}
            </Button>{/if}
        </Tile>
      {/if}
      {#if picked === "held" && view.holds}<div>
          <Row icon="lock" title={desk.ruken.rooms.held} href="/staff/money-held" />
        </div>{/if}
      {#if picked === "cant" && view.owes.length}
        <Tile title={w.why.owes}>
          <ul data-owes>
            {#each view.owes as one (one.id)}<li>
                <Row
                  icon="you"
                  title={nameOf(one)}
                  line={w.owes(money(-one.cents))}
                  href={view.opens && one.name ? accountAddress(one.id) : undefined}
                />
              </li>{/each}
          </ul>
        </Tile>
      {/if}
    {/if}
  </div>
</StaffPage>
{#if toast}<Toast message={toast} kind="plain" ongone={() => (toast = "")} />{/if}

<style>
  .tiles {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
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
    display: grid;
    justify-items: start;
    gap: var(--space-2);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
