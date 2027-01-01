<!-- "Pick a file, or drop it here" for a .zip, a video or a picture (components.md section 5), following the Upload
     machine (section 9): none, picking, refused (with why), going (with how far), up, failed. The page runs the machine;
     this block hands it the picked file and draws where it is. -->
<script lang="ts">
  import ProgressBar from "./ProgressBar.svelte";
  import Button from "./Button.svelte";
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";
  import type { UploadState } from "../machines/upload.ts";
  import { getWords } from "./words.ts";
  import { pickPickingWords } from "../words/picking/index.ts";

  const words = getWords();
  const w = pickPickingWords(words.locale);

  type Why = keyof typeof w.file.why;
  let {
    accept,
    now = "none",
    why,
    percent = 0,
    name,
    pick = w.file.pick,
    hint,
    onpick,
    onstop,
    onretry,
  }: {
    accept: string;
    now?: UploadState;
    why?: Why;
    percent?: number;
    name?: string;
    /** What the button says while nothing is picked, and a line under it. */
    pick?: string;
    hint?: string;
    onpick?: (file: File) => void;
    onstop?: () => void;
    onretry?: () => void;
  } = $props();

  let input: HTMLInputElement | undefined = $state();
  let over = $state(false);
  const take = (files: FileList | null | undefined) => {
    const file = files?.[0];
    if (file) onpick?.(file);
  };
</script>

<div
  class="drop"
  class:over
  data-state={now}
  role="group"
  aria-label={pick}
  ondragover={event => {
    event.preventDefault();
    over = true;
  }}
  ondragleave={() => (over = false)}
  ondrop={event => {
    event.preventDefault();
    over = false;
    take(event.dataTransfer?.files);
  }}
>
  {#if now === "going"}
    <p class="name">{name}</p>
    <ProgressBar value={percent / 100} label={w.file.going(percent)} />
    <p class="quiet">{w.file.going(percent)}</p>
    <Button variant="quiet" onclick={onstop}>{w.file.stop}</Button>
  {:else if now === "up"}
    <Icon name="check" />
    <p class="name">{name}</p>
    <p class="quiet" role="status">{w.file.up}</p>
  {:else if now === "failed"}
    <p class="name">{name}</p>
    <FieldError text={w.file.failed} />
    <Button variant="quiet" onclick={onretry}><Icon name="restart" size="small" />{words.common.tryAgain}</Button>
  {:else}
    <input
      bind:this={input}
      class="hidden"
      type="file"
      {accept}
      tabindex="-1"
      aria-hidden="true"
      onchange={event => take(event.currentTarget.files)}
    />
    <span class="mark"><Icon name="up" /></span>
    <Button onclick={() => input?.click()}>
      {over ? w.file.drop : now === "refused" ? w.file.another : pick}
    </Button>
    {#if hint}<p class="quiet">{hint}</p>{/if}
    {#if now === "refused" && why}<FieldError text={w.file.why[why]} />{/if}
  {/if}
</div>

<style>
  .drop {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--list-height);
    padding: var(--space-5);
    border-radius: var(--radius-drop);
    background: var(--felt-raised);
    box-shadow: inset 0 0 0 var(--line) var(--drop-edge);
    text-align: center;
  }
  .over {
    background: var(--felt-deep);
    box-shadow: inset 0 0 0 var(--ring-width) var(--pay-light);
  }
  .hidden {
    display: none;
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--drop-mark);
    height: var(--drop-mark);
    border-radius: var(--radius-round);
    corner-shape: var(--corner-round);
    background: var(--felt);
    color: var(--pay-light);
  }
  .name {
    margin: 0;
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    overflow-wrap: anywhere;
  }
  .quiet {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / 1 var(--font-text);
  }
</style>
