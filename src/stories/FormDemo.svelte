<!-- The Form machine wired to fields (components.md section 9), as a screen will wire it: typing moves blank to typing,
     both fields filled moves to ready, Send moves to sending, and the page's answer moves on from there. `answer` says
     what the stand-in server says. Not part of the library. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../lib/ui/Button.svelte";
  import FieldError from "../lib/ui/FieldError.svelte";
  import TextField from "../lib/ui/TextField.svelte";
  import { form, type FormState } from "../lib/machines/form.ts";

  let {
    start = "blank",
    name: firstName = "",
    words: firstWords = "",
    answer = "yes",
    error,
  }: {
    start?: FormState;
    name?: string;
    words?: string;
    answer?: "yes" | "wrong" | "offline" | "wait";
    error?: string;
  } = $props();

  // The story's starting values are read once, as a screen's saved draft would be.
  const machine = form.create(untrack(() => start));
  let now = $state<FormState>(machine.state);
  machine.subscribe(next => (now = next));
  let name = $state(untrack(() => firstName));
  let about = $state(untrack(() => firstWords));
  let wrong = $state<string | undefined>(untrack(() => error));

  const go = (event: Parameters<typeof machine.send>[0]) => machine.can(event) && machine.send(event);
  const typed = () => {
    wrong = undefined;
    go("type");
    if (name !== "" && about !== "") go("complete");
    else if (name === "" && about === "") go("clear");
    else go("incomplete");
  };
  const send = () => {
    if (!go("send")) return;
    if (answer === "wait") return;
    if (answer === "wrong") wrong = "Pick a shorter name. 20 letters at most.";
    go(answer);
  };
</script>

<div class="form" data-state={now}>
  <TextField label="Your name" bind:value={name} error={wrong} oninput={typed} />
  <TextField label="About you" bind:value={about} oninput={typed} />
  {#if now === "noConnection"}<FieldError text="No connection. Check your Wi-Fi or data, then try again." />{/if}
  {#if now === "locked"}<FieldError text="Too many tries. Wait a little, then try again." />{/if}
  {#if now === "saved"}<p class="saved" role="status">Saved</p>{:else if now !== "locked"}
    <Button
      wide
      state={now === "sending" ? "busy" : "rest"}
      disabled={now === "blank" || now === "typing"}
      onclick={now === "noConnection" ? () => go("retry") : send}
    >
      {now === "noConnection" ? "Try again" : "Save"}
    </Button>
  {/if}
</div>

<style>
  .form {
    display: grid;
    gap: var(--space-4);
    width: 100%;
  }
  .saved {
    margin: 0;
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
</style>
