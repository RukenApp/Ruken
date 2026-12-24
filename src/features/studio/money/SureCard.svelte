<!-- Linktree, studio.html#pwp -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import CodeBoxes from "../../../lib/ui/CodeBoxes.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import PasswordField from "../../../lib/ui/PasswordField.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { ask, type Said } from "./ask.ts";

  let { go, form = false, old = false, sample, onproof, onclose }: {
    /** What the button says: Save where the next thing is the save. */ go: string;
    /** A form about them opens next, and no bank or wallet changes. */ form?: boolean;
    /** They said it was them before, and that ran out. */ old?: boolean;
    /** For the catalogue: what a press was answered. */ sample?: Said;
    onproof: (proof: string) => void; onclose: () => void;
  } = $props();
  const words = getWords(), w = pickMoneyWords(words.locale), { sure } = w, id = $props.id();
  let password = $state(""), code = $state(""), busy = $state<"" | "check" | "text">("");
  /** What the boxes ask for, once a code went somewhere. */
  let sent = $state(""), problem = $state(untrack(() => old ? sure.old : ""));
  const WHY: Record<string, string> = { wrongpw: sure.wrongPassword, wrong: sure.wrongCode, old: words.code.tooOld, many: sure.many, locked: sure.many, unsent: sure.unsent, gone: w.add.gone };

  function heard({ outcome, proof, end }: Said, texting: boolean) {
    code = problem = "";
    if (outcome === "ok" && proof) return onproof(proof);
    if (outcome === "sent" && end) sent = sure.code(end);
    else if (outcome === "emailed") sent = sure.emailCode;
    else problem = WHY[outcome] ?? (texting ? sure.noText : sure.failed);
  }
  untrack(() => { if (sample) heard(sample, false); });

  async function press(text = false) {
    if (busy) return;
    problem = text ? "" : sent ? code.length < 6 ? sure.emptyCode : "" : password ? "" : sure.empty;
    if (problem) return;
    busy = text ? "text" : "check";
    const said = await ask("POST", "sure", text ? { text } : sent ? { code } : { password });
    busy = "";
    heard(said, text);
  }
  function withPassword() {
    sent = code = problem = "";
  }
</script>

<Card open look="solid" title={sure.title} busy={!!busy} {onclose}>
  <form {id} inert={!!busy} data-sure={sent ? "code" : "password"} data-state={busy ? "checking" : problem ? "failed" : "rest"} onsubmit={event => { event.preventDefault(); void press(); }}>
    <p>{form ? sure.formLine : sure.line}</p>
    {#if sent}
      <CodeBoxes fieldsOnly label={sent} bind:value={code} />
      <div><Button variant="link" onclick={withPassword}>{sure.usePassword}</Button></div>
    {:else}
      <PasswordField label={sure.password} bind:value={password} />
      <div><Button variant="link" state={busy === "text" ? "busy" : "rest"} busyWord={sure.texting} onclick={() => press(true)}>{sure.text}</Button></div>
    {/if}
    {#if problem}<FieldError text={problem} />{/if}
  </form>
  {#snippet actions()}
    <div class="buttons">
      <Button wide form={id} type="submit" state={busy === "check" ? "busy" : busy ? "disabled" : "rest"} busyWord={sure.checking}>{go}</Button>
      {#if sent}<Button variant="link" state={busy === "text" ? "busy" : "rest"} onclick={() => press(true)}>{words.code.resend}</Button>{/if}
    </div>
  {/snippet}
</Card>

<style>
  form, .buttons { display: grid; gap: var(--space-3); min-width: 0; overflow-wrap: anywhere; }
  p { margin: 0; }
</style>
