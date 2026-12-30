<!-- Xbox Game Pass, studio.html#s-kit -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import Button from "../../lib/ui/Button.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { codeFrom } from "../games/games.browser.ts";
  import { SIGNALS_MAX } from "../kit/kit.browser.ts";
  import { post } from "./answers.ts";
  import type { MySignal } from "./kit-lines.ts";
  import "./studio.css";

  let {
    slug,
    signals,
    ask,
  }: { slug: string; signals: MySignal[]; /** For the catalogue: what is open. */ ask?: "add" | "stop" } = $props();
  const { locale } = getWords(),
    all = pickSellingWords(locale),
    w = all.kit,
    { studio } = pickMakerWords(locale);
  const api = $derived("/api/make/" + slug + "/signals");

  let adding = $state(untrack(() => ask === "add")),
    kind = $state("event"),
    better = $state("higher"),
    name = $state(""),
    code = $state("");
  let asks = $state(untrack(() => ask === "stop")),
    stopping = $state(untrack(() => signals[0]));
  /** `add`, or the id of the one that is changing. */
  let busy = $state(""),
    problem = $state(""),
    tried = $state(""),
    heading = $state<HTMLElement>(),
    form = $state<HTMLElement>();
  const madeCode = $derived(codeFrom(name)),
    asksCode = $derived(!!name.trim() && !madeCode),
    full = $derived(signals.length >= SIGNALS_MAX);
  /** The problem to show under the list. Starting one that another window started first leaves none. The card that stops one says its own. */
  const said = $derived(asks || signals.some(({ id, stopped }) => id === tried && !stopped) ? "" : problem);
  $effect(() => {
    void [kind, better, name, code];
    problem = "";
  });

  /** Sends one change and reads the page again, so its lines and its count are right too, also after a refusal: another window
   *  may have changed them. An answer that was lost has no reason of its own, and with no connection reading would take the
   *  page away with what they typed. What had the focus is shut away meanwhile, so a refusal gives it back. */
  async function change(what: string, path: string, body: object, done = () => {}, method = "POST") {
    if (busy) return;
    const at = document.activeElement as HTMLElement | null;
    busy = tried = what;
    problem = "";
    let refusal = "";
    try {
      await post(path, body, all.failed, undefined, method);
    } catch (e) {
      refusal = e instanceof Error ? e.message : all.failed;
    }
    if (refusal !== all.failed) await invalidateAll();
    if (refusal) problem = refusal;
    else done();
    busy = "";
    await giveLostFocus(() => (problem && at?.isConnected && at !== document.body ? at : heading));
  }
  const add = () =>
    change(
      "add",
      api,
      {
        kind,
        name,
        ...(asksCode && code.trim() && { code: code.trim() }),
        ...(kind === "stat" && { lowerIsBetter: better === "lower" }),
      },
      () => (adding = false),
    );
  const again = ({ id, kind, code, name, lowerIsBetter }: MySignal) =>
    change(id, api, { kind, code, name, lowerIsBetter });
  const stop = ({ id }: MySignal) => change(id, api + "/" + id, {}, () => (asks = false), "DELETE");

  async function start() {
    name = code = problem = "";
    adding = true;
    await giveLostFocus(() => form?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]'));
  }
  async function cancel() {
    problem = "";
    adding = false;
    await giveLostFocus(() => heading);
  }
</script>

<section
  class="stack"
  data-signals
  data-state={busy
    ? "saving"
    : said || (asks && problem)
      ? "failed"
      : adding
        ? "typing"
        : signals.length
          ? "ready"
          : "empty"}
>
  <h3 bind:this={heading} tabindex="-1">{w.yours}</h3>
  {#each signals as signal (signal.id)}
    <div class="signal" data-signal={signal.code} data-stopped={signal.stopped || undefined}>
      <div class="group said">
        <b>{signal.name}</b>
        <span class="hint">
          {[
            w[signal.kind],
            signal.kind === "stat" && (signal.lowerIsBetter ? w.lower : w.higher),
            signal.stopped && w.stopped,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <code>{signal.code}</code>
      </div>
      <div class="does">
        {#if signal.stopped}
          <Button
            variant="quiet"
            aria-label={w.toOne(w.again, signal.name)}
            state={busy === signal.id ? "busy" : busy ? "disabled" : "rest"}
            busyWord={studio.saving}
            onclick={() => again(signal)}
          >
            {w.again}
          </Button>
        {:else}
          <CopyButton label={all.copy} text={signal.code} />
          <Button
            variant="remove"
            aria-label={w.toOne(w.stop, signal.name)}
            state={busy ? "disabled" : "rest"}
            onclick={() => {
              stopping = signal;
              problem = "";
              asks = true;
            }}
          >
            {w.stop}
          </Button>
        {/if}
      </div>
    </div>
  {/each}
  {#if adding}
    <form
      class="stack"
      bind:this={form}
      onsubmit={event => {
        event.preventDefault();
        void add();
      }}
    >
      <div class="stack" inert={!!busy}>
        <ChoiceList
          label={w.add}
          bind:value={kind}
          choices={[
            { value: "event", title: w.event },
            { value: "stat", title: w.stat },
          ]}
        />
        <TextField label={w.name} bind:value={name} hint={all.letters([...name].length, 40)} />
        {#if asksCode}<TextField label={all.achievements.code} bind:value={code} hint={all.wrong.noCode} />
        {:else if madeCode}<p class="hint" data-code>{all.achievements.code} <code>{madeCode}</code></p>{/if}
        {#if kind === "stat"}<ChoiceList
            label={w.better}
            bind:value={better}
            choices={[
              { value: "higher", title: w.higher },
              { value: "lower", title: w.lower },
            ]}
          />{/if}
      </div>
      {#if said}<FieldError text={said} />{/if}
      <div class="split">
        <Button variant="plain" state={busy ? "disabled" : "rest"} onclick={cancel}>{studio.cancel}</Button>
        <Button type="submit" state={busy === "add" ? "busy" : busy ? "disabled" : "rest"} busyWord={studio.saving}>
          {studio.save}
        </Button>
      </div>
    </form>
  {:else}
    {#if said}<FieldError text={said} />{/if}
    {#if full}<p class="hint" data-full>{w.full}</p>
    {:else}<div><Button variant="quiet" state={busy ? "disabled" : "rest"} onclick={start}>{w.add}</Button></div>{/if}
  {/if}
</section>
{#if stopping}
  <ConfirmCard
    bind:open={asks}
    question={w.stopAsk(stopping.name)}
    line={w.stopLine}
    yes={w.stop}
    keep={w.keep}
    error={problem || undefined}
    state={busy ? "busy" : "rest"}
    busyWord={studio.saving}
    onyes={() => stopping && stop(stopping)}
    onclose={() => (problem = "")}
  />
{/if}

<style>
  h3 {
    margin: 0;
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .signal {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    border-top: var(--line) solid var(--wash);
    padding-top: var(--space-3);
  }
  .said {
    flex: 1 1 14rem;
  }
  .does {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  code {
    min-width: 0;
  }
  /* The panel has the colour of a quiet button, so these would look like plain words. */
  .stack :global(:is(.button.quiet, .button.remove, .rk-choice:not([data-state="checked"]))) {
    background: var(--felt);
  }
</style>
