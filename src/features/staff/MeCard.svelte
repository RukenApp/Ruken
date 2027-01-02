<!-- Who you are on staff, and Sign out (staff.html .meq). Reference: Xbox Game Pass's account card. -->
<script lang="ts">
  import { applyAction, enhance, type SubmitFunction } from "$app/forms";
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  type Phase = "rest" | "busy" | "failed";
  let {
    name,
    photo,
    job,
    initial = "rest",
    onclose,
  }: { name: string; photo: string | null; job: string; initial?: Phase; onclose: () => void } = $props();
  const w = pickStaffWords(getWords().locale).shell;
  let phase = $state<Phase>(untrack(() => initial)),
    language = $state(false);

  const leave: SubmitFunction = ({ cancel }) => {
    if (phase === "busy") return cancel();
    phase = "busy";
    return async ({ result }) => {
      if (result.type === "redirect") return applyAction(result);
      phase = "failed";
    };
  };
</script>

<Card open look="solid" title={w.you} busy={phase === "busy"} onlanguage={() => (language = true)} {onclose}>
  <div class="who" data-staff-me data-state={phase}>
    <span aria-hidden="true"><Face src={photo ?? undefined} {name} /></span>
    <span><b>{name}</b><small>{w.signedIn(job)}</small></span>
  </div>
  <p>{w.signOutLine}</p>
  {#if phase === "failed"}<FieldError text={w.nogo} />{/if}
  {#snippet actions()}
    <form method="post" action="/staff/sign-in?/sign-out" use:enhance={leave}>
      <Button wide type="submit" busyWord={w.signingOut} state={phase === "busy" ? "busy" : "rest"}>{w.signOut}</Button>
    </form>
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .who {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  .who > :last-child {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  b {
    font-weight: var(--weight-strong);
  }
  small {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
