<!-- Linktree, studio.html#tax -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import Button from "../../../lib/ui/Button.svelte";
  import Chips from "../../../lib/ui/Chips.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import type { TaxForm } from "../../money/money.browser.ts";
  import { ask, HOME, reasonOf, signInTo, type Said } from "./ask.ts";
  import FormFrame from "./FormFrame.svelte";
  import SureCard from "./SureCard.svelte";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let {
    visit = (path: string) => location.assign(path),
    reload = invalidateAll,
    home = HOME,
    form,
    sample,
  }: {
    visit?: (path: string) => void;
    reload?: () => Promise<void>;
    /** Where it goes back to. Money doesn't open for everyone who can be paid. */ home?: typeof HOME | "/studio";
    form: TaxForm;
    /** For the catalogue: a done form that they change, the form that is open, what the last press was answered, and that a change of it may not have been sent. */ sample?: {
      change?: boolean;
      url?: string;
      said?: Said;
      kept?: boolean;
    };
  } = $props();
  const words = getWords(),
    w = pickMoneyPageWords(words.locale),
    { tax } = w;

  let where = $state<string>(untrack(() => form.where ?? "us")),
    changing = $state(untrack(() => !!sample?.change));
  let url = $state(untrack(() => sample?.url ?? "")),
    said = $state<Said | null>(untrack(() => sample?.said ?? null));
  /** They came back from a form that changes a done one. */
  let kept = $state(untrack(() => !!sample?.kept));
  let busy = $state(false),
    asks = $state<"" | "first" | "again">(""),
    heading = $state<HTMLElement>();
  const signIn = () => visit(signInTo("/studio/money/tax"));
  // It stays in this page, for as long as it lasts.
  let proof = "";

  const step = $derived(
    form.young ? "young" : url ? "form" : form.state !== "done" ? form.state : changing ? "change" : "done",
  );
  const problem = $derived.by(() => {
    switch (said?.outcome) {
      case undefined:
        return "";
      case "down":
        return tax.down;
      case "unfinished":
        return tax.notDone;
      case "many":
      case "gone":
        return reasonOf(said!, w);
      default:
        return w.sure.failed;
    }
  });

  async function open() {
    if (busy) return;
    if (!proof) {
      asks = "first";
      return;
    }
    busy = true;
    said = null;
    const answer = await ask("POST", "tax", { where, proof });
    busy = false;
    if (answer.outcome === "expired") {
      proof = "";
      asks = "again";
      return;
    }
    if (answer.outcome === "form") url = answer.url ?? "";
    // The page says it itself, once it knows how old they are.
    else if (answer.outcome === "young") await reload();
    else said = answer;
    await giveLostFocus(() => heading);
  }
  function proved(fresh: string) {
    proof = fresh;
    asks = "";
    void open();
  }
  /** The form came back, or they closed it. The company may need a while to read it, and it may have been left half way: Ruken can't tell which. */
  async function shut() {
    const before = form.state;
    url = "";
    await reload();
    if (form.state === "done") {
      kept = before === "done";
      changing = false;
    } else if (form.state === before) said = { outcome: "unfinished" };
    await giveLostFocus(() => heading);
  }
  function change(to: boolean) {
    changing = to;
    where = form.where ?? "us";
    kept = false;
    said = null;
    void giveLostFocus(() => heading);
  }
</script>

<RoomTop href={home} label={home === HOME ? w.title : w.studioName} say={home === HOME ? w.back : w.studio} />
<section class="studio rk-solid" data-tax={step} data-state={busy ? "busy" : problem ? "failed" : "ready"}>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{step === "done" ? tax.done : tax.title}</h1>
    {#if step !== "young"}<p class="hint">{step === "done" ? tax.doneLine : tax.line}</p>{/if}
  </div>
  {#if step === "form"}
    <FormFrame
      {url}
      title={tax.form}
      ondone={shut}
      onclose={shut}
      ondown={() => {
        url = "";
        said = { outcome: "down" };
      }}
    />
  {:else if step === "young"}
    <div class="panel group">
      <h2>{w.pay["under-18"].title}</h2>
      <p>{w.pay["under-18"].line}</p>
    </div>
  {:else if step === "done"}
    {#if kept}<p role="status">{tax.kept}</p>{/if}
    {#if form.where}
      <div class="panel group">
        <p class="hint">{tax.said}</p>
        <p><strong>{tax[form.where]}</strong></p>
      </div>
    {/if}
    <div><Button variant="quiet" onclick={() => change(true)}>{tax.change}</Button></div>
    <p class="hint">{tax.goesOn}</p>
    <p class="hint">{tax.safe}</p>
  {:else}
    <div class="stack" inert={busy}>
      {#if step === "fix"}
        <div class="panel group">
          <h2>{w.pay.tax.fix}</h2>
          <p>{w.pay.tax.fixLine}</p>
        </div>
      {/if}
      <div class="group">
        <h2>{tax.where}</h2>
        <Chips
          label={tax.where}
          chips={[
            { value: "us", label: tax.us },
            { value: "other", label: tax.other },
          ]}
          value={[where]}
          onpick={id => {
            where = id;
          }}
        />
      </div>
      <p class="hint">{tax.safe}</p>
    </div>
    <div class="split foot">
      {#if problem}<FieldError text={problem} />{/if}
      {#if step === "change"}<Button variant="quiet" state={busy ? "disabled" : "rest"} onclick={() => change(false)}>
          {tax.keep}
        </Button>{/if}
      {#if said?.outcome === "gone"}
        <Button onclick={signIn}>{words.common.signIn}</Button>
      {:else}
        <Button state={busy ? "busy" : "rest"} busyWord={w.add.opening} onclick={open}>
          {#if problem && said?.outcome !== "unfinished"}<Icon
              name="restart"
              size="small"
            />{w.retry}{:else}{tax.open}{/if}
        </Button>
      {/if}
    </div>
  {/if}
</section>

{#if asks}
  {#key asks}<SureCard
      go={w.sure.go}
      line={w.sure.formLine}
      old={asks === "again"}
      onproof={proved}
      onsignin={signIn}
      onclose={() => {
        asks = "";
        void giveLostFocus(() => heading);
      }}
    />{/key}
{/if}

<style>
  .foot {
    justify-content: end;
  }
</style>
