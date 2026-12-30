<!-- Linktree, studio.html#cashout -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import Button from "../../../lib/ui/Button.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import type { PayPage } from "../../money/money.browser.ts";
  import { ask, HOME, inTheWay, payday, reasonOf, signInTo, type Said } from "./ask.ts";
  import FormFrame from "./FormFrame.svelte";
  import SureCard from "./SureCard.svelte";
  import { moneyFormat } from "./written.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  type Kind = "bank" | "usdc";
  let {
    visit = (path: string) => location.assign(path),
    reload = invalidateAll,
    home = HOME,
    how,
    down = false,
    sample,
  }: {
    visit?: (path: string) => void;
    reload?: () => Promise<void>;
    /** Where it goes back to. Money doesn't open for everyone who can be paid. */ home?: typeof HOME | "/studio";
    how: PayPage;
    /** Coinflow couldn't be asked about their check just now, so `how` has what it said last. */ down?: boolean;
    /** For the catalogue: what they picked, and what the last press was answered, the form that is open, and that they finished it. */ sample?: {
      picked?: Kind;
      said?: Said;
      form?: string;
      finished?: boolean;
    };
  } = $props();
  const words = getWords(),
    { locale } = words,
    w = pickMoneyPageWords(locale),
    { add, ways } = w,
    PAY = "/studio/money/pay",
    ADD = "/studio/money/pay/add",
    TAX = "/studio/money/tax",
    { price } = moneyFormat(locale);

  let picked = $state<string>(untrack(() => sample?.picked ?? how.now ?? "bank")),
    said = $state<Said | null>(untrack(() => sample?.said ?? null));
  let busy = $state(false),
    form = $state(untrack(() => sample?.form ?? "")),
    heading = $state<HTMLElement>();
  let finished = $state(untrack(() => !!sample?.finished));
  let asks = $state<{ go: string; line: string; old: boolean; run: (proof: string) => Promise<void> } | null>(null);
  // It stays in this page, for as long as it lasts.
  let proof = "",
    last = () => {};

  const bank = $derived(picked === "bank"),
    place = $derived(bank ? how.bank : how.wallet),
    isNow = $derived(picked === how.now);
  /** Nobody pays them yet, so nothing here names a day or opens a form that asks who they are. */
  const young = $derived(how.state === "under-18");
  /** They finished the form, and Coinflow can't be asked yet what came of it. So nothing here says that they still have to, or that it didn't work. */
  const unasked = $derived(finished && down && how.state === "check-no");
  const standing = $derived(
    young || (isNow && !place?.refused)
      ? unasked
        ? w.pay["check-no"].unasked
        : inTheWay(how, w, how.ask?.first)
      : null,
  );
  /** Save is there for what is picked, unless something else on the page is what they have to do about it. */
  const saves = $derived(!!place && !place.refused && !standing?.go && !(isNow && how.ask));
  const saved = $derived(said?.outcome === "saved" || said?.outcome === "confirmed"),
    problem = $derived(!said || saved ? "" : said.outcome === "down" ? add.down : reasonOf(said, w));
  const signIn = () => visit(signInTo(PAY));
  /** A press that didn't work is tried again with the one main button, so what is in a card steps back. */
  const lead = $derived(problem ? "quiet" : "main");
  const on = (day: string) => payday(day, locale);
  const goAdd = () => visit(ADD + (bank ? "" : "?wallet"));
  const choices = $derived([
    { value: "bank", title: ways.cash, line: how.bank ? ways.toBank(how.bank.last4) : ways.noBank },
    { value: "usdc", title: ways.usdc, line: how.wallet ? ways.toWallet(how.wallet.last4) : ways.noWallet },
  ]);

  /** What the last press was answered was about the other one, and so is trying it again. */
  function pick(kind: string) {
    if (kind === picked) return;
    picked = kind;
    said = null;
    last = () => {};
  }
  function sure(go: string, run: (proof: string) => Promise<void>, line: string = w.sure.line) {
    last = () => sure(go, run, line);
    if (proof) void run(proof);
    else asks = { go, line, old: false, run };
  }
  function proved(fresh: string) {
    const run = asks?.run;
    proof = fresh;
    asks = null;
    void run?.(fresh);
  }
  async function press(method: "POST" | "PUT", path: string, body: object, again: () => void) {
    if (busy) return;
    busy = true;
    said = null;
    const answer = await ask(method, path, body);
    if (answer.outcome === "expired") {
      proof = "";
      again();
      if (asks) asks.old = true;
    } else if (answer.outcome === "form") form = answer.url ?? "";
    else {
      // They may have been answered already, in another window.
      if (["saved", "confirmed", "missing", "young"].includes(answer.outcome)) await reload();
      // The page says it itself, once it knows how old they are.
      said = answer.outcome === "young" ? null : answer;
    }
    busy = false;
    await giveLostFocus(() => heading);
  }

  /** Pays the bank or the wallet they picked. One that said no is tried again only with its own button. */
  function save(tryAgain = false) {
    const way = place?.way;
    if (!way) return;
    if (isNow && !tryAgain) return visit(home);
    sure(ways.save, sent => press("PUT", "pay/again", { way, proof: sent, tryAgain }, () => save(tryAgain)));
  }
  function confirm() {
    const way = how.ask?.way;
    sure(ways.save, sent => press("PUT", "pay/confirm", { way: way ?? "", proof: sent }, confirm), w.sure.yoursLine);
  }
  /** Coinflow checks who they are on the form where it asks for a bank. Here it is opened for that alone, so what it says of a bank changes nothing. */
  function check() {
    sure(w.sure.go, sent => press("POST", "pay/bank", { proof: sent }, check), w.sure.formLine);
  }
  async function shut(done: boolean) {
    form = "";
    if (done) await askAgain();
    await giveLostFocus(() => heading);
  }
  /** Loading the page is what asks Coinflow. */
  async function askAgain() {
    if (busy) return;
    busy = finished = true;
    await reload();
    busy = false;
    await giveLostFocus(() => heading);
  }
</script>

{#snippet change()}{#if !(young && bank)}<Button variant="quiet" onclick={goAdd}>
      {bank ? ways.changeBank : ways.changeWallet}
    </Button>{/if}{/snippet}

<RoomTop href={home} label={home === HOME ? w.title : w.studioName} say={home === HOME ? w.back : w.studio} />
<section
  class="studio rk-solid"
  data-pay={how.state}
  data-state={busy ? "busy" : problem ? "failed" : saved ? "saved" : "ready"}
>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{ways.title}</h1>
    {#if !young}<p class="hint">{ways.line}</p>{/if}
  </div>
  {#if form}
    <FormFrame
      url={form}
      title={add.form}
      ondone={() => shut(true)}
      onclose={() => shut(false)}
      ondown={() => {
        form = "";
        said = { outcome: "down" };
      }}
    />
  {:else}
    {#if how.set}<p class="note" data-set>
        <Icon name="info" /><span>
          {ways.set(on(how.set.day), how.set.kind === "bank" ? ways.setBank : ways.setWallet, on(how.set.from))}
        </span>
      </p>{/if}
    <div class="stack" inert={busy}>
      <div class="ways"><ChoiceList label={ways.title} bind:value={() => picked, pick} {choices} /></div>
      {#if standing}
        <div class="panel group" data-standing={how.state}>
          <h2>{standing.title}</h2>
          <p>{standing.line}</p>
          {#if how.ask}
            <p class="address" data-address>
              {#each how.ask.address.match(/.{1,4}/g) ?? [] as part, at (at)}<span>{part}</span>{/each}
            </p>
            <div class="split start">
              <Button variant={lead} onclick={confirm}>{add.yes}</Button>
              <Button variant="quiet" onclick={goAdd}>{add.no}</Button>
            </div>
          {:else if standing.go}
            <div>
              <Button
                variant={lead}
                onclick={() => (how.state === "tax" ? visit(TAX) : unasked ? askAgain() : check())}
              >
                {standing.go}
              </Button>
            </div>
          {/if}
        </div>
      {/if}
      {#if !how.now && !young}
        <div class="panel group">
          <h2>{ways.next}</h2>
          <p>{ways.nothing}</p>
          <div><Button variant={lead} onclick={goAdd}>{bank ? ways.addBank : ways.addWallet}</Button></div>
        </div>
      {:else if !place}
        {#if !(young && bank)}
          <div class="panel group">
            <h2>{bank ? ways.noBank : ways.noWalletTitle}</h2>
            <p>{ways.noWalletLine}</p>
            <div><Button variant={lead} onclick={goAdd}>{bank ? ways.addBank : ways.addWallet}</Button></div>
          </div>
        {/if}
      {:else if place.refused}
        <div class="panel group" data-refused>
          <h2>{bank ? ways.said : ways.walletSaid}</h2>
          <p>{bank ? add.refused : add.walletRefused}</p>
          <div class="split start">
            <Button variant={lead} onclick={() => save(true)}>{bank ? add.tryAgain : add.tryWallet}</Button>
            {#if !(young && bank)}<Button variant="quiet" onclick={goAdd}>
                {bank ? ways.addBank : ways.addWallet}
              </Button>{/if}
          </div>
        </div>
      {:else if isNow && how.state === "ready" && how.next}
        <div class="panel group">
          <h2>{ways.next}</h2>
          <div class="split">
            <p>
              <span class="hint">{on(how.next.day)}</span><br /><strong>
                {(how.next.kind === "bank" ? ways.inBank : ways.inUsdc)(price(how.next.cents))}
              </strong>
            </p>
            {@render change()}
          </div>
        </div>
      {:else if how.state !== "confirm" || !isNow}
        <div class="panel split">
          <strong>{(bank ? ways.bank : ways.wallet)(place.last4)}</strong>
          {@render change()}
        </div>
      {/if}
    </div>
    {#if problem || saved || saves}
      <div class="split foot">
        {#if problem}<FieldError text={problem} />{:else if saved}<p class="hint" role="status">
            {how.state === "ready" && said?.from ? ways.saved(on(said.from)) : add.saved}
          </p>{/if}
        {#if said?.outcome === "gone"}
          <Button onclick={signIn}>{words.common.signIn}</Button>
        {:else if problem}
          <Button state={busy ? "busy" : "rest"} busyWord={ways.saving} onclick={() => last()}>
            <Icon name="restart" size="small" />{w.retry}
          </Button>
        {:else if saves}
          <Button state={busy ? "busy" : "rest"} busyWord={ways.saving} onclick={() => save()}>{ways.save}</Button>
        {/if}
      </div>
    {/if}
  {/if}
</section>

{#if asks}
  {#key asks.old}<SureCard
      go={asks.go}
      line={asks.line}
      old={asks.old}
      onproof={proved}
      onsignin={signIn}
      onclose={() => {
        asks = null;
        void giveLostFocus(() => heading);
      }}
    />{/key}
{/if}

<style>
  .address {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    font: var(--weight-strong) var(--text-lg) / var(--line-text) var(--font-text);
    overflow-wrap: normal;
  }
  .note {
    display: flex;
    gap: var(--space-2);
  }
  .start {
    justify-content: start;
  }
  .foot {
    justify-content: end;
  }
  .ways :global(.rk-choice) {
    background: var(--felt-raised);
  }
  .ways :global(.rk-choice[data-state="checked"]) {
    background: var(--felt-deep);
  }
  @media (min-width: 37.5625rem) {
    .ways :global(.rk-choices) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
