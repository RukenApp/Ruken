<!-- Linktree, studio.html#cashout -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { PayPage } from "../../money/money.browser.ts";
  import { ask, inTheWay, payday, reasonOf, type Said } from "./ask.ts";
  import FormFrame from "./FormFrame.svelte";
  import SureCard from "./SureCard.svelte";
  import "../studio.css";

  type Kind = "bank" | "usdc";
  let { visit = (path: string) => location.assign(path), reload = invalidateAll, how, owed, sample }: {
    visit?: (path: string) => void; reload?: () => Promise<void>;
    how: PayPage; /** What the next pay comes to, already written. Left out while it isn't known. */ owed?: string;
    /** For the catalogue: what they picked, and what the last press was answered. */ sample?: { picked?: Kind; said?: Said; form?: string };
  } = $props();
  const { locale } = getWords(), w = pickMoneyWords(locale), { add, ways, pay } = w, MONEY: string = "/studio/money", ADD = "/studio/money/pay/add", TAX = "/studio/money/tax";

  let picked = $state<string>(untrack(() => sample?.picked ?? how.now ?? "bank")), said = $state<Said | null>(untrack(() => sample?.said ?? null));
  let busy = $state(false), form = $state(untrack(() => sample?.form ?? "")), heading = $state<HTMLElement>();
  let asks = $state<{ go: string; form: boolean; old: boolean; run: (proof: string) => Promise<void> } | null>(null);
  // It stays in this page, for as long as it lasts.
  let proof = "", last = () => {};

  const bank = $derived(picked === "bank"), place = $derived(bank ? how.bank : how.wallet), isNow = $derived(picked === how.now);
  const standing = $derived(isNow && !place?.refused ? inTheWay(how, w, how.ask?.first) : null);
  const saved = $derived(said?.outcome === "saved" || said?.outcome === "confirmed"), problem = $derived(!said || saved ? "" : said.outcome === "down" ? add.down : reasonOf(said, w));
  /** A press that didn't work is tried again with the one main button, so what is in a card steps back. */
  const lead = $derived(problem ? "quiet" : "main");
  const on = (day: string) => payday(day, locale);
  const goAdd = () => visit(ADD + (bank ? "" : "?wallet"));
  const choices = $derived([
    { value: "bank", title: ways.cash, line: how.bank ? ways.toBank(how.bank.last4) : ways.noBank },
    { value: "usdc", title: ways.usdc, line: how.wallet ? ways.toWallet(how.wallet.last4) : ways.noWallet },
  ]);

  function sure(go: string, run: (proof: string) => Promise<void>, form = false) {
    last = () => sure(go, run, form);
    if (proof) void run(proof);
    else asks = { go, form, old: false, run };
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
      if (["saved", "confirmed", "missing"].includes(answer.outcome)) await reload();
      said = answer;
    }
    busy = false;
    await giveLostFocus(() => heading);
  }

  /** Pays the bank or the wallet they picked. One that said no is tried again only with its own button. */
  function save(tryAgain = false) {
    const way = place?.way;
    if (!way) return;
    if (isNow && !tryAgain) return visit(MONEY);
    sure(ways.save, sent => press("PUT", "pay/again", { way, proof: sent, tryAgain }, () => save(tryAgain)));
  }
  function confirm() {
    const way = how.ask?.way;
    sure(ways.save, sent => press("PUT", "pay/confirm", { way: way ?? "", proof: sent }, confirm));
  }
  /** Coinflow checks who they are on the form where it asks for a bank. Here it is opened for that alone, so what it says of a bank changes nothing. */
  function check() {
    sure(w.sure.go, sent => press("POST", "pay/bank", { proof: sent }, check), true);
  }
  async function shut(done: boolean) {
    form = "";
    if (done) await reload();
    await giveLostFocus(() => heading);
  }
</script>

{#snippet change()}<Button variant="quiet" onclick={goAdd}>{bank ? ways.changeBank : ways.changeWallet}</Button>{/snippet}

<section class="studio rk-solid" data-pay={how.state} data-state={busy ? "busy" : problem ? "failed" : saved ? "saved" : "ready"}>
  <a href={resolve(MONEY)}><Icon name="back" />{w.title}</a>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{ways.title}</h1>
    <p class="hint">{ways.line}</p>
  </div>
  {#if form}
    <FormFrame url={form} title={add.form} close={add.close} ondone={() => shut(true)} onclose={() => shut(false)} ondown={() => { form = ""; said = { outcome: "down" }; }} />
  {:else}
    {#if how.set}<p class="note" data-set><Icon name="info" /><span>{ways.set(on(how.set.day), how.set.kind === "bank" ? ways.setBank : ways.setWallet, on(how.set.from))}</span></p>{/if}
    <div class="stack" inert={busy}>
      <div class="ways"><ChoiceList label={ways.title} bind:value={picked} {choices} /></div>
      {#if standing}
        <div class="panel group" data-standing={how.state}>
          <h2>{standing.title}</h2>
          <p>{standing.line}</p>
          {#if how.ask}
            <p class="address" data-address>{#each how.ask.address.match(/.{1,4}/g) ?? [] as part, at (at)}<span>{part}</span>{/each}</p>
            <div class="split start">
              <Button variant={lead} onclick={confirm}>{add.yes}</Button>
              <Button variant="quiet" onclick={goAdd}>{add.no}</Button>
            </div>
          {:else if standing.go}
            <div><Button variant={lead} onclick={() => how.state === "tax" ? visit(TAX) : check()}>{standing.go}</Button></div>
          {/if}
        </div>
      {/if}
      {#if !how.now}
        <div class="panel group">
          <h2>{ways.next}</h2>
          <p>{ways.nothing}</p>
          <div><Button variant={lead} onclick={goAdd}>{bank ? ways.addBank : ways.addWallet}</Button></div>
        </div>
      {:else if !place}
        <div class="panel group">
          <h2>{bank ? ways.noBank : ways.noWalletTitle}</h2>
          <p>{ways.noWalletLine}</p>
          <div><Button variant={lead} onclick={goAdd}>{bank ? ways.addBank : ways.addWallet}</Button></div>
        </div>
      {:else if place.refused}
        <div class="panel group" data-refused>
          <h2>{bank ? ways.said : ways.walletSaid}</h2>
          <p>{bank ? add.refused : add.walletRefused}</p>
          <div class="split start">
            <Button variant={lead} onclick={() => save(true)}>{bank ? add.tryAgain : add.tryWallet}</Button>
            <Button variant="quiet" onclick={goAdd}>{bank ? ways.addBank : ways.addWallet}</Button>
          </div>
        </div>
      {:else if isNow && how.state === "ready" && how.next}
        <div class="panel group">
          <h2>{ways.next}</h2>
          <div class="split">
            <p><span class="hint">{on(how.next.day)}</span><br /><strong>{owed ? (how.next.kind === "bank" ? ways.inBank : ways.inUsdc)(owed) : (how.next.kind === "bank" ? ways.bank : ways.wallet)(how.next.last4)}</strong></p>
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
    {#if problem || saved || place && !place.refused && !standing?.go && !how.ask}
      <div class="split foot">
        {#if problem}<FieldError text={problem} />{:else if saved}<p class="hint" role="status">{how.state === "ready" && said?.from ? ways.saved(on(said.from)) : add.saved}</p>{/if}
        {#if problem}
          <Button state={busy ? "busy" : "rest"} busyWord={ways.saving} onclick={() => last()}><Icon name="restart" size="small" />{w.retry}</Button>
        {:else if place && !place.refused && !standing?.go && !how.ask}
          <Button state={busy ? "busy" : "rest"} busyWord={ways.saving} onclick={() => save()}>{ways.save}</Button>
        {/if}
      </div>
    {/if}
  {/if}
</section>

{#if asks}
  {#key asks.old}<SureCard go={asks.go} form={asks.form} old={asks.old} onproof={proved} onclose={() => { asks = null; void giveLostFocus(() => heading); }} />{/key}
{/if}

<style>
  .address { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-3); font: var(--weight-strong) var(--text-lg) / var(--line-text) var(--font-text); overflow-wrap: normal; }
  .note { display: flex; gap: var(--space-2); }
  .start { justify-content: start; }
  .foot { justify-content: end; }
  .ways :global(.rk-choice) { background: var(--felt-raised); }
  .ways :global(.rk-choice[data-state="checked"]) { background: var(--felt-deep); }
  @media (min-width: 37.5625rem) { .ways :global(.rk-choices) { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
