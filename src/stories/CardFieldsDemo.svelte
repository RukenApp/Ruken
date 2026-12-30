<!-- Fields where most of them live: in a Card (sheets.html sign up, join.html). `typing` brings the gamepad keyboard up
     on the name field as the pad's bottom button does, so the card's typing shape shows. Not part of the library. -->
<script lang="ts">
  import { tick } from "svelte";
  import BirthdayField from "../lib/ui/BirthdayField.svelte";
  import Button from "../lib/ui/Button.svelte";
  import Card from "../lib/ui/Card.svelte";
  import PhoneField from "../lib/ui/PhoneField.svelte";
  import TextField from "../lib/ui/TextField.svelte";
  import { PAD_TYPE } from "../lib/pad/pad-focus.ts";

  let { typing = false }: { typing?: boolean } = $props();
  let open = $state(true);
  let name = $state("Sam");
  const years = Array.from({ length: 100 }, (_, at) => 2013 - at);

  $effect(() => {
    if (!typing) return;
    // Once every part of the page has drawn and the keyboard listens, as a press comes after a page has drawn.
    void tick().then(() => {
      const field = document.querySelector<HTMLInputElement>("dialog input[autocomplete=name]");
      if (!field) return;
      field.focus();
      dispatchEvent(new CustomEvent(PAD_TYPE, { detail: field }));
    });
  });
</script>

<div data-state={typing ? "typing" : "fields"}>
  <Card bind:open title="Make an account">
    <PhoneField />
    <BirthdayField label="Your birthday" {years} />
    <TextField label="Your name" bind:value={name} autocomplete="name" />
    {#snippet actions()}<Button wide>Make my account</Button>{/snippet}
  </Card>
</div>
