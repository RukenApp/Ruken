<!-- Where an email's "Stop these emails" leads: one button, with or without an account. Reference: Linktree. -->
<script lang="ts">
  import { tick } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickPlayerNewsWords } from "../../lib/words/playernews/index.ts";
  import LinkButton from "./LinkButton.svelte";
  import PageTop from "./PageTop.svelte";

  let {
    side,
    stop,
    initial = "rest",
  }: {
    side: "player" | "maker";
    stop: () => Promise<void>;
    /** For the catalogue: how it stands without a press. */
    initial?: "rest" | "failed" | "done";
  } = $props();
  const w = pickPlayerNewsWords(getWords().locale);
  // svelte-ignore state_referenced_locally
  let going = $state<"rest" | "sending" | "failed" | "done">(initial),
    done = $state<HTMLElement>();

  async function press() {
    if (going === "sending") return;
    going = "sending";
    try {
      await stop();
      going = "done";
      await tick();
      giveFocus(done);
    } catch {
      going = "failed";
    }
  }
</script>

<div data-stop-emails data-state={going}>
  {#if going === "done"}
    <div class="done" bind:this={done} tabindex="-1"><PageTop title={w.stop.done} line={w.stop.line} /></div>
    <p>{w.stop.still}</p>
    <LinkButton
      href={side === "player" ? resolve("/settings/[section]", { section: "emails" }) : resolve("/studio/notices")}
    >
      {w.stop.back}
    </LinkButton>
  {:else}
    <PageTop title={w.stop.title} line={w.stop[side]} />
    <p>{w.stop.still}</p>
    <Button state={going === "sending" ? "busy" : "rest"} onclick={press}>{w.stop.press}</Button>
    {#if going === "failed"}<FieldError text={w.failed} />{/if}
  {/if}
</div>

<style>
  div {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: start;
    gap: var(--space-5);
    max-width: 46rem;
  }
  p {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
</style>
