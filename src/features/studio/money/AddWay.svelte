<!-- Linktree, studio.html#addpay -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import Button from "../../../lib/ui/Button.svelte";
  import Chips from "../../../lib/ui/Chips.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import { giveFocus, giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import { ask, HOME, inTheWay, payday, reasonOf, signInTo, type Said, type Standing } from "./ask.ts";
  import FormFrame from "./FormFrame.svelte";
  import SureCard from "./SureCard.svelte";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  type Step = "pick" | "address" | "form" | "twice" | "checking" | "saved" | "down" | "failed";
  let {
    visit = (path: string) => location.assign(path),
    reload = invalidateAll,
    home = HOME,
    wallet = false,
    network,
    stands,
    sample,
  }: {
    visit?: (path: string) => void;
    /** Asks the page for how they stand now. */ reload?: () => Promise<void>;
    /** Where it goes back to. Money doesn't open for everyone who can be paid. */ home?: typeof HOME | "/studio";
    /** It opens on a wallet, not on a bank. */ wallet?: boolean;
    /** The network a wallet has to be on. */ network: string;
    stands: Standing;
    /** For the catalogue: the step it is at, and what the last press was answered. */ sample?: {
      step?: Step;
      typed?: string;
      said?: Said;
      sure?: Said | true;
    };
  } = $props();
  const words = getWords(),
    { locale } = words,
    w = pickMoneyPageWords(locale),
    { add, ways } = w,
    PAY = "/studio/money/pay",
    TAX = "/studio/money/tax";

  let isWallet = $state(untrack(() => wallet)),
    step = $state<Step>(untrack(() => sample?.step ?? (wallet ? "address" : "pick")));
  let typed = $state(untrack(() => sample?.typed ?? "")),
    wrong = $state(false),
    said = $state<Said | null>(untrack(() => sample?.said ?? null));
  /** What the button says while something is on its way. */
  let doing = $state<string>(untrack(() => (wallet ? ways.saving : add.checking)));
  let url = $state(untrack(() => sample?.said?.url ?? "")),
    heading = $state<HTMLElement>(),
    yours = $state<HTMLElement>();
  /** What waits for "Is it you?", and whether they were asked before. */
  let asks = $state<{ go: string; old: boolean; run: (proof: string) => Promise<void> } | null>(
    untrack(() => (sample?.sure ? { go: ways.save, old: false, run: async () => undefined } : null)),
  );
  // Both proofs stay in this page. The second one ends the form and does nothing else.
  let proof = "",
    finishing = "",
    last = () => {};
  /** An address is often copied with a space or a line end in it. */
  const address = $derived(typed.replace(/\s/g, "")),
    first = $derived<Step>(isWallet ? "address" : "pick"),
    blocked = $derived(inTheWay(stands, w));
  /** Coinflow asks who they are on the form for a bank, and nobody pays anyone under 18 yet, so it doesn't open for them. */
  const barred = $derived(!isWallet && stands.state === "under-18");
  const refused = $derived(step === "failed" && said?.outcome === "refused"),
    older = $derived(step === "failed" && said?.outcome === "older");
  const problem = $derived(
    step === "down"
      ? said?.outcome === "unsaved"
        ? add.notSaved
        : add.down
      : step !== "failed" || !said
        ? ""
        : refused
          ? add.refused
          : older
            ? add.older(said.last4 ?? "")
            : said.outcome === "unfinished"
              ? add.unfinished
              : reasonOf(said, w),
  );

  const signIn = () => visit(signInTo(PAY + "/add" + (isWallet ? "?wallet" : "")));
  /** What a new step is about. */
  const top = () => (step === "twice" ? yours : heading);
  function show(next: Step) {
    step = next;
    // Safari gives a pressed button no focus, so the title has it from the wait before this step.
    void giveLostFocus(top).then(() => {
      if (document.activeElement === heading) giveFocus(top());
    });
  }
  function pick(id: string) {
    isWallet = id === "wallet";
    said = null;
    wrong = false;
    show(first);
  }

  /** Runs what needs a proof with the one they have, or asks for one first. */
  function sure(go: string, run: (proof: string) => Promise<void>) {
    last = () => sure(go, run);
    if (proof) void run(proof);
    else asks = { go, old: false, run };
  }
  function proved(fresh: string) {
    const run = asks?.run;
    proof = fresh;
    asks = null;
    void run?.(fresh);
  }
  async function press(word: string, method: "POST" | "PUT", path: string, body: object, again: () => void) {
    doing = word;
    show("checking");
    const answer = await ask(method, path, body);
    if (answer.outcome === "expired") {
      proof = "";
      show(isWallet && path === "pay/wallet" ? "twice" : first);
      again();
      if (asks) asks.old = true;
      return;
    }
    said = answer;
    switch (answer.outcome) {
      case "form":
        url = answer.url ?? "";
        finishing = answer.proof ?? "";
        return show("form");
      case "saved":
        await reload();
        return show("saved");
      case "address":
        wrong = true;
        return show("address");
      case "young":
        await reload();
        said = null;
        return show(first);
      case "down":
        // The form was finished already. Only what it says of the bank is missing.
        if (method === "PUT") said = { outcome: "unsaved" };
        return show("down");
      default:
        return show("failed");
    }
  }

  function open() {
    sure(w.sure.go, sent => press(add.opening, "POST", "pay/bank", { proof: sent }, open));
  }
  function finish() {
    last = finish;
    void press(add.checking, "PUT", "pay/bank", { proof: finishing }, open);
  }
  function save() {
    sure(ways.save, sent => press(ways.saving, "PUT", "pay/wallet", { address, proof: sent }, save));
  }
  /** One that said no is tried again, and one from before is chosen again. */
  function again(tryAgain: boolean) {
    const way = said?.way ?? "";
    sure(ways.save, sent =>
      press(ways.saving, "PUT", "pay/again", { way, proof: sent, tryAgain }, () => again(tryAgain)),
    );
  }
  /** Before anything is saved, the server says whether it can be an address. It does that with no proof, and then the proof is what is missing. */
  async function look() {
    last = look;
    wrong = !address;
    if (wrong) return;
    doing = ways.saving;
    show("checking");
    const answer = await ask("PUT", "pay/wallet", { address, proof: "" });
    said = answer;
    wrong = answer.outcome === "address";
    show(wrong ? "address" : answer.outcome === "expired" ? "twice" : "failed");
  }
</script>

<RoomTop href={PAY} label={ways.title} />
<section
  class="studio rk-solid"
  data-pay-way={asks ? "is-it-you" : step}
  data-state={step === "checking" ? "busy" : problem || wrong ? "failed" : "ready"}
>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{step === "saved" ? add.done : add.title}</h1>
    {#if step !== "saved"}<p class="hint">{isWallet ? add.walletLine : add.bankLine}</p>{/if}
  </div>
  {#if step === "form"}
    <FormFrame {url} title={add.form} ondone={finish} onclose={() => show(first)} ondown={() => show("down")} />
  {:else if step === "twice"}
    <div class="panel group">
      <h2 bind:this={yours} tabindex="-1">{add.yours}</h2>
      <p class="address" data-address>
        {#each address.match(/.{1,4}/g) ?? [] as part, at (at)}<span>{part}</span>{/each}
      </p>
      <p>{add.twice}</p>
      <p class="hint">{add.network(network)}</p>
    </div>
    <div class="split foot">
      <Button variant="quiet" onclick={() => show("address")}>{add.no}</Button>
      <Button onclick={save}>{add.yes}</Button>
    </div>
  {:else if step === "saved"}
    <div class="panel saved">
      {#if blocked && stands.state === "tax" && stands.tax === "none"}
        <EmptyState
          icon="check"
          title={blocked.title}
          line={(isWallet ? add.walletTax : add.bankTax)(said?.last4 ?? "")}
        />
      {:else if blocked}
        <EmptyState icon="check" title={add.saved} />
        <div class="group next">
          <h2>{blocked.title}</h2>
          <p>{blocked.line}</p>
        </div>
      {:else}
        <EmptyState
          icon="check"
          title={add.saved}
          line={(said?.kind === "usdc" ? add.walletFrom : add.bankFrom)(
            payday(said?.from ?? "", locale),
            said?.last4 ?? "",
          )}
        />
      {/if}
      {#if said?.told}<p class="hint">{add.told}</p>{/if}
      {#if blocked?.go && stands.state === "tax"}
        <Button onclick={() => visit(TAX)}>{blocked.go}</Button>
        <Button variant="quiet" onclick={() => visit(PAY)}>{add.later}</Button>
      {:else}
        <Button onclick={() => visit(blocked ? PAY : home)}>{add.finish}</Button>
      {/if}
    </div>
  {:else}
    <div class="stack" inert={step === "checking"}>
      <Chips
        label={add.title}
        chips={[
          { value: "bank", label: add.bank },
          { value: "wallet", label: add.wallet },
        ]}
        value={[isWallet ? "wallet" : "bank"]}
        onpick={pick}
      />
      {#if isWallet}
        <div class="group">
          <p>{add.twice}</p>
          <p>{add.network(network)}</p>
          <p class="hint">{add.usdc}</p>
        </div>
        <TextArea
          label={add.address}
          bind:value={typed}
          rows={2}
          exact
          error={wrong ? add.walletWrong : undefined}
          oninput={() => {
            wrong = false;
            if (step === "failed") step = "address";
          }}
        />
      {:else if barred && blocked}
        <div class="panel group">
          <h2>{blocked.title}</h2>
          <p>{blocked.line}</p>
        </div>
      {:else}
        <p class="panel">{add.formLine}</p>
      {/if}
    </div>
    {#if !barred}
      <div class="split foot">
        {#if problem}<FieldError text={problem} />{/if}
        {#if refused || older}
          <Button variant="quiet" onclick={open}>{add.open}</Button>
          <Button onclick={() => again(refused)}>{refused ? add.tryAgain : add.useIt}</Button>
        {:else if problem && said?.outcome === "gone"}
          <Button onclick={signIn}>{words.common.signIn}</Button>
        {:else if problem && said?.outcome !== "unfinished"}
          <Button onclick={() => last()}><Icon name="restart" size="small" />{w.retry}</Button>
        {:else}
          <Button state={step === "checking" ? "busy" : "rest"} busyWord={doing} onclick={isWallet ? look : open}>
            {isWallet ? ways.save : add.open}
          </Button>
        {/if}
      </div>
    {/if}
  {/if}
</section>

{#if asks}
  {#key asks.old}<SureCard
      go={asks.go}
      line={w.sure.line}
      old={asks.old}
      sample={sample?.sure === true ? undefined : sample?.sure}
      onproof={proved}
      onsignin={signIn}
      onclose={() => {
        asks = null;
        void giveLostFocus(top);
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
  .saved {
    display: grid;
    justify-items: center;
    gap: var(--space-4);
  }
  .saved :global(.button) {
    width: min(22rem, 100%);
  }
  .next {
    text-align: center;
  }
  .foot {
    justify-content: end;
  }
</style>
