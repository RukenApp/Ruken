<!-- Six boxes for a texted code (components.md section 5), following the Code machine (section 9): waiting, checking,
     right, wrong, too old, too many, resent. One real input sits over the boxes, so the phone offers the texted code and
     a paste fills all six. Its words and buttons are sheets.html #code's: Check the code; Send it again, which waits 30
     seconds after a resend; Change number; and Send me a new code in place of Check once a code is too old. The page
     runs the machine and the wait, and passes both in. -->
<script lang="ts">
  import { watchInputWay } from "../pad/input-way.ts";
  import Button from "./Button.svelte";
  import FieldError from "./FieldError.svelte";
  import type { CodeState } from "../machines/code.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    value = $bindable(""),
    now = "waiting",
    waitLeft = 0,
    fieldsOnly = false,
    label = words.code.label,
    wrong = words.code.wrong,
    resent = words.code.resent,
    oncomplete,
    onresend,
    onchangenumber,
  }: {
    value?: string;
    now?: CodeState;
    waitLeft?: number;
    fieldsOnly?: boolean;
    /** The words for a code that was not texted, such as a code app's. */
    label?: string;
    wrong?: string;
    resent?: string;
    oncomplete?: (code: string) => void;
    onresend?: () => void;
    onchangenumber?: () => void;
  } = $props();

  const id = $props.id();
  let focused = $state(false);
  const line = $derived(
    now === "wrong" ? wrong : now === "tooOld" ? words.code.tooOld : now === "tooMany" ? words.code.tooMany : undefined,
  );
  const numbers = (text: string) => text.replace(/\D/g, "");
  // What was just put in ends at the caret, so anything over six comes off there and pushes no other number out.
  const typing = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement,
      caret = input.selectionEnd ?? input.value.length;
    const after = numbers(input.value.slice(caret)).slice(0, 6);
    const before = numbers(input.value.slice(0, caret)).slice(0, 6 - after.length);
    const next = before + after,
      changed = next !== value;
    if (input.value !== next) {
      input.value = next;
      input.setSelectionRange(before.length, before.length);
    }
    value = next;
    if (changed && next.length === 6) oncomplete?.(next);
  };
  watchInputWay();
</script>

<div class="code" data-state={now}>
  <label class="label" for={id}>{label}</label>
  <span class="boxes" class:wrong={line !== undefined}>
    <input
      {id}
      {value}
      inputmode="numeric"
      autocomplete="one-time-code"
      disabled={now === "checking" || now === "right" || now === "tooMany"}
      aria-invalid={line ? true : undefined}
      aria-describedby={line ? `${id}-line` : undefined}
      oninput={typing}
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
    />
    {#each [0, 1, 2, 3, 4, 5] as at (at)}
      <span class="box rk-field" class:cur={focused && at === Math.min(value.length, 5)} aria-hidden="true">
        {value[at] ?? ""}
      </span>
    {/each}
  </span>
  {#if now === "right"}<p class="status ok" role="status">{words.code.right}</p>{/if}
  {#if now === "resent"}<p class="status" role="status">{resent}</p>{/if}
  {#if line}<FieldError id="{id}-line" text={line} />{/if}
  {#if !fieldsOnly}
    {#if now === "tooOld"}
      <Button wide onclick={onresend}>{words.code.resend}</Button>
    {:else if now !== "right"}
      <Button
        wide
        state={now === "checking" ? "busy" : now === "tooMany" || value.length < 6 ? "disabled" : "rest"}
        busyWord={words.code.checking}
        onclick={() => oncomplete?.(value)}
      >
        {words.code.check}
      </Button>
    {/if}
    {#if now !== "right" && now !== "checking"}
      <div class="two">
        {#if now !== "tooOld"}<Button variant="quiet" state={waitLeft > 0 ? "disabled" : "rest"} onclick={onresend}>
            {waitLeft > 0 ? words.code.wait(waitLeft) : words.code.again}
          </Button>{/if}
        <Button variant="quiet" onclick={onchangenumber}>{words.code.changeNumber}</Button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .code {
    display: grid;
    gap: var(--space-3);
    width: 100%;
  }
  .label {
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  /* Six boxes in a narrow card can be drawn lower than a finger needs, and what is pressed is the whole row. */
  .boxes {
    position: relative;
    display: grid;
    align-content: center;
    min-height: var(--target-small);
    grid-template-columns: repeat(6, minmax(0, var(--code-box)));
    justify-content: center;
    gap: var(--space-2);
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    border: 0;
    font-size: var(--text-lg);
    caret-color: transparent;
    cursor: text;
  }
  .box {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: var(--radius-field);
    font: var(--weight-strong) var(--text-xl) / 1 var(--font-text);
  }
  .cur {
    box-shadow: 0 0 0 var(--ring-width) var(--pay-light);
  }
  .wrong .box {
    box-shadow: 0 0 0 var(--ring-width) var(--wrong);
  }
  .wrong .cur {
    box-shadow: 0 0 0 var(--ring-width) var(--pay-light);
  }
  input:focus-visible {
    outline: none;
    box-shadow: none;
  }
  /* The ring for keys and the pad only, as on every field (tokens.css .rk-field); the lit box shows where typing goes. */
  :global(:root:is(:not([data-way="pointer"]), [data-pad="on"])) .boxes:has(input:focus-visible) {
    outline: var(--ring-width) solid var(--ring);
    outline-offset: var(--ring-gap);
    border-radius: var(--radius-field);
  }
  [data-state="checking"] .boxes,
  [data-state="tooMany"] .boxes {
    opacity: 0.6;
  }
  .status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font: var(--weight-strong) var(--text-sm) / var(--line-tight) var(--font-text);
    color: var(--sage);
  }
  .ok {
    color: var(--pay-light);
  }
  .two {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .boxes {
      grid-template-columns: repeat(6, minmax(0, var(--code-box-phone)));
    }
    .box {
      font-size: var(--text-lg);
    }
  }
  @media (max-height: 22rem) and (min-width: 30rem) and (orientation: landscape) {
    .code {
      --code-box: var(--code-box-phone);
      gap: var(--space-1);
    }
  }
</style>
