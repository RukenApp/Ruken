<!-- Linktree rooms with the single question and action of studio.html#q-maker. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { page } from "$app/state";
  import { clearFocus } from "../../lib/ui/clear-focus.ts";
  import { enhance, type SubmitFunction } from "$app/forms";
  import { onDestroy, type Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import type { EditorProblem } from "./ports.ts";
  import { kept } from "./keep.ts";

  let {
    title,
    back,
    children,
    preview,
    previewStays = false,
    action,
    disabled,
    issue = $bindable(),
    prepare,
    upload,
    shown,
  }: {
    title: string;
    back?: "/make/page" | "/make/page/links" | { link: string };
    children: Snippet<[boolean]>;
    /** What their page will look like: above the question, or beside it on a sideways screen. */
    preview?: Snippet;
    /** On a phone it stays in sight while they scroll through what they can pick. */
    previewStays?: boolean;
    action?: string;
    disabled?: boolean;
    issue?: EditorProblem;
    shown?: "busy" | "saved";
    upload?: (button: HTMLElement | null, signal: AbortSignal) => Promise<EditorProblem | null>;
    prepare?: (form: FormData, button: HTMLElement | null) => Promise<"send" | "stop">;
  } = $props();
  const words = pickProfileWords(getWords().locale).pageEditor;
  let pending = $state<AbortController>();
  let saved = $state(false);
  const phase = $derived(
    shown ??
      (pending
        ? upload
          ? "busy"
          : "saving"
        : issue?.suggestions
          ? "taken"
          : issue
            ? "failed"
            : saved
              ? "saved"
              : "rest"),
  );
  onDestroy(() => pending?.abort());
  $effect(() => {
    const current = pending;
    if (!current) return;
    const timeout = setTimeout(() => {
      current.abort();
      pending = undefined;
      issue = { problem: words.failed };
    }, WAIT_BUDGET_MS);
    return () => clearTimeout(timeout);
  });

  const submit: SubmitFunction<Record<string, unknown>, EditorProblem> = async ({
    controller,
    cancel,
    formData,
    submitter,
  }) => {
    if (pending) return cancel();
    pending = controller;
    saved = false;
    issue = undefined;
    try {
      if (upload) {
        const problem = await upload(submitter, controller.signal);
        if (!controller.signal.aborted) {
          issue = problem ?? undefined;
          saved = !problem;
          pending = undefined;
        }
        return cancel();
      }
      if ((await prepare?.(formData, submitter)) === "stop" || controller.signal.aborted) {
        pending = undefined;
        return cancel();
      }
    } catch {
      if (controller.signal.aborted) return cancel();
      issue = { problem: words.failed };
      pending = undefined;
      return cancel();
    }

    return async ({ result, update }) => {
      if (controller.signal.aborted) return;
      if (result.type === "success" || result.type === "redirect") {
        await update({ reset: false });
        saved = true;
      } else {
        issue = result.type === "failure" && result.data ? result.data : { problem: words.failed };
      }
      pending = undefined;
    };
  };
</script>

<section
  class="editor rk-solid rk-light-fields"
  class:beside={!!preview}
  class:stays={previewStays}
  data-editor
  {@attach previewStays && clearFocus}
  data-state={phase}
>
  {#if back}
    <a href={resolve(kept(typeof back === "string" ? back : `/make/page/links/${back.link}`))} class="back">
      <Icon name="back" size="small" />{words.back}
    </a>
  {/if}
  <h1>{title}</h1>
  {#if preview}<div class="preview">{@render preview()}</div>{/if}
  <form
    method="post"
    action={"?as=" + String(page.data.as ?? "me")}
    enctype="multipart/form-data"
    use:enhance={submit}
    data-state={phase}
  >
    {@render children(!!pending || shown === "busy")}
    {#if issue}<FieldError text={issue.problem} />{/if}
    {#if upload && phase === "saved"}<strong role="status">{words.saved}</strong>{/if}
    {#if action}
      <Button
        type="submit"
        wide
        state={pending || shown === "busy" ? "busy" : disabled ? "disabled" : "rest"}
        busyWord={words.saving}
      >
        {action}
      </Button>
    {/if}
  </form>
</section>

<style>
  .editor,
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
  .editor {
    width: min(100%, var(--help-width));
    margin: auto;
    padding: var(--space-4) var(--space-2) var(--space-7);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    overflow-wrap: anywhere;
  }
  h1 {
    margin: 0;
    font: var(--pg-title-weight) var(--title-lg) / var(--line-tight) var(--font-display);
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    justify-self: start;
    min-height: var(--target-small);
    color: var(--chalk);
    text-decoration: none;
  }
  .preview {
    align-self: start;
  }
  @media (orientation: landscape) and (min-width: 40rem) {
    .beside {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
      width: min(100%, calc(var(--help-width) * 1.6));
      column-gap: var(--space-5);
    }
    .beside > :is(.back, h1) {
      grid-column: 1 / -1;
    }
    .preview {
      position: sticky;
      top: calc(var(--top-row-height) + var(--space-3));
    }
  }
  @media (orientation: portrait) and (max-width: 37.5rem) {
    /* Not a grid: there, what is stuck can't leave its own row. */
    .stays {
      display: flex;
      flex-direction: column;
    }
    .stays > .back {
      align-self: start;
    }
    .stays > .preview {
      align-self: stretch;
      position: sticky;
      top: var(--top-row-height);
      z-index: var(--layer-top);
    }
    /* What a key reaches stops clear of it. */
    .stays form :global(button) {
      scroll-margin-top: calc(var(--top-row-height) + var(--target-big) * 3);
    }
  }
  @media (max-width: 37.5rem), (max-height: 30rem) {
    h1 {
      font-size: var(--title-md);
    }
    .editor {
      gap: var(--space-3);
      padding-top: var(--space-2);
    }
  }
</style>
