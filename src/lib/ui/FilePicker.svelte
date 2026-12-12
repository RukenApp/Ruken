<!-- "Pick a file, or drop it here" for a .zip, a video or a picture (components.md section 5), following the Upload
     machine (section 9): none, picking, refused (with why), going (with how far), up, failed. The page runs the machine;
     this block hands it the picked file and draws where it is. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";
  import type { UploadState } from "../machines/upload.ts";
  import { words } from "../words/en.ts";

  type Why = keyof typeof words.file.why;
  let {
    accept,
    now = "none",
    why,
    percent = 0,
    name,
    onpick,
    onstop,
    onretry,
  }: {
    accept: string;
    now?: UploadState;
    why?: Why;
    percent?: number;
    name?: string;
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
  aria-label={words.file.pick}
  ondragover={(event) => {
    event.preventDefault();
    over = true;
  }}
  ondragleave={() => (over = false)}
  ondrop={(event) => {
    event.preventDefault();
    over = false;
    take(event.dataTransfer?.files);
  }}
>
  {#if now === "going"}
    <p class="name">{name}</p>
    <span class="bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={words.file.going(percent)}><span style="inline-size: {percent}%"></span></span>
    <p class="quiet">{words.file.going(percent)}</p>
    <Button variant="quiet" onclick={onstop}>{words.file.stop}</Button>
  {:else if now === "up"}
    <Icon name="check" />
    <p class="name">{name}</p>
    <p class="quiet" role="status">{words.file.up}</p>
  {:else if now === "failed"}
    <p class="name">{name}</p>
    <FieldError text={words.file.failed} />
    <Button variant="quiet" onclick={onretry}><Icon name="restart" size="small" />{words.common.tryAgain}</Button>
  {:else}
    <input bind:this={input} class="hidden" type="file" {accept} tabindex="-1" aria-hidden="true" onchange={(event) => take(event.currentTarget.files)} />
    <span class="mark"><Icon name="up" /></span>
    <Button onclick={() => input?.click()}>{over ? words.file.drop : now === "refused" ? words.file.another : words.file.pick}</Button>
    {#if now === "refused" && why}<FieldError text={words.file.why[why]} />{/if}
  {/if}
</div>

<style>
  .drop { display: grid; justify-items: center; align-content: center; gap: var(--space-3); width: 100%; min-height: var(--list-height); padding: var(--space-5); border-radius: var(--radius-drop); background: var(--felt-raised); box-shadow: inset 0 0 0 var(--line) var(--drop-edge); text-align: center; }
  .over { background: var(--felt-deep); box-shadow: inset 0 0 0 var(--ring-width) var(--pay-light); }
  .hidden { display: none; }
  .mark { display: grid; place-items: center; width: var(--drop-mark); height: var(--drop-mark); border-radius: var(--radius-round); corner-shape: var(--corner-round); background: var(--felt); color: var(--pay-light); }
  .name { margin: 0; font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); overflow-wrap: anywhere; }
  .quiet { margin: 0; color: var(--sage); font: var(--weight-text) var(--text-sm) / 1 var(--font-text); }
  .bar { display: block; width: 100%; height: var(--space-2); border-radius: var(--radius-chip); background: var(--past); overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--pay); }
</style>
