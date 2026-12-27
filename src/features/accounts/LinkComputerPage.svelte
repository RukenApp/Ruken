<!-- Linktree account page, with the V1 terminal approval. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { ComputerAsk } from "./settings.ts";

  const words = getWords();
  const w = words.linkComputer;
  let { ask, result = null }: {
    ask: ComputerAsk | null; result?: "yes" | "no" | keyof typeof w.problem | null;
  } = $props();
  let language = $state(false);
  let busy = $state(false);
  const done = $derived(result === "yes" || result === "no");
  const title = $derived(result === "yes" ? words.common.done : result === "no" ? w.refused : ask ? w.title : w.type);
  const back = () => location.assign("/settings");
  const devices = () => location.assign("/settings/devices");
</script>

<Card open lightFields look="solid" {title} onclose={back} onlanguage={() => language = true}>
  <div class="ask" data-state={busy ? "saving" : done ? "saved" : result ? "failed" : "rest"}>
    {#if done}
      <p role="status">{result === "yes" ? w.done : w.stopped}</p>
    {:else}
      {#if ask}
        <strong>{ask.code}</strong>
        <p>{w.from(ask.from, ask.seconds)}</p>
        <p>{w.named(ask.name)}</p>
        {#if ask.warning}<FieldError text={ask.warning} />{/if}
        {#if ask.reads}<p>{ask.reads}</p>{/if}
        <p>{w.caution}</p>
      {:else}
        <p>{w.instructions}</p>
        <form id="link-code" method="get" action="/me/link">
          <TextField label={w.code} name="code" most={9} />
        </form>
      {/if}
      {#if result && result !== "yes" && result !== "no"}<FieldError text={w.problem[result]} />{/if}
    {/if}
  </div>
  {#snippet actions()}
    {#if done || result === "too_many_computers"}
      <Button wide onclick={result === "no" ? back : devices}>{result === "no" ? w.back : w.see}</Button>
    {:else if ask}
      <form method="post" onsubmit={() => busy = true}>
        {#each (ask.warning ? ["no", "yes"] : ["yes", "no"]) as answer, i (answer)}
          <Button wide variant={i ? "quiet" : "main"} type="submit" name="answer" value={answer}
            state={busy ? "busy" : "rest"}>{answer === "yes" ? w.yes : w.no}</Button>
        {/each}
      </form>
    {:else}
      <Button wide type="submit" form="link-code">{words.gettingIn.next}</Button>
      <Button wide variant="quiet" onclick={back}>{w.back}</Button>
    {/if}
  {/snippet}
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  .ask, form { display: grid; gap: var(--space-3); overflow-wrap: anywhere; }
  strong { font-size: var(--text-xl); }
  @media (orientation: landscape) and (max-height: 31.25rem) {
    form[method="post"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
