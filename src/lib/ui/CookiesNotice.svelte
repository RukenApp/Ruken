<!-- The cookies notice (components.md section 6; getting-in.md; owner card 2026-12-11 22:55 UTC): sign-in cookies
     always stay and need no yes; two switches are up to you, then Save. "What always stays" turns the notice to the
     list of what stays, with a way back to the choices. Settings and the Cookies page offer the same two switches. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import IconButton from "./IconButton.svelte";
  import Switch from "./Switch.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    breaks = $bindable(false),
    likes = $bindable(false),
    view = $bindable("choices"),
    now = "rest",
    onsave,
    onwhole,
  }: {
    breaks?: boolean;
    likes?: boolean;
    view?: "choices" | "keep";
    now?: "rest" | "saving" | "failed";
    onsave?: (choices: { breaks: boolean; likes: boolean }) => void;
    onwhole?: () => void;
  } = $props();
  const c = words.cookies;
</script>

<section class="notice" aria-labelledby="rk-cookies-title" data-state={view === "keep" ? "keep" : now}>
  {#if view === "choices"}
    <h2 id="rk-cookies-title">{c.title}</h2>
    <p>{c.line}</p>
    <div class="switches">
      <Switch bind:checked={breaks} title={c.breaks.title} line={c.breaks.line} />
      <Switch bind:checked={likes} title={c.likes.title} line={c.likes.line} />
    </div>
    <p class="note">{c.note}</p>
    <Button wide state={now === "saving" ? "busy" : now} busyWord={words.common.saving} onclick={() => onsave?.({ breaks, likes })} data-pad-first="">{c.save}</Button>
    <Button variant="link" onclick={() => (view = "keep")}>{c.keep}</Button>
  {:else}
    <header><IconButton icon="back" label={words.common.back} onclick={() => (view = "choices")} /><h2 id="rk-cookies-title">{c.keep}</h2></header>
    <dl>
      {#each c.keeps as keep (keep.title)}<div><dt>{keep.title}</dt><dd>{keep.line}</dd></div>{/each}
    </dl>
    <p class="note">{c.keepNote}</p>
    <Button wide onclick={() => (view = "choices")} data-pad-first="">{c.back}</Button>
    <Button variant="link" onclick={onwhole}>{c.whole}</Button>
  {/if}
</section>

<style>
  .notice { display: grid; gap: var(--space-3); width: min(100%, var(--card-width-upright)); padding: var(--space-5); border-radius: var(--radius-card); background: var(--felt-raised); color: var(--chalk); box-shadow: var(--card-shadow); }
  header { display: flex; align-items: center; gap: var(--space-2); margin-left: calc(var(--space-2) * -1); }
  h2 { margin: 0; font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--pg-font); }
  p { margin: 0; font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text); }
  .switches { display: grid; gap: var(--space-2); }
  .note { color: var(--sage); font-size: var(--text-sm); }
  dl { display: grid; gap: var(--space-3); margin: 0; }
  dt { font: var(--weight-strong) var(--text-md) / 1.3 var(--font-text); }
  dd { margin: 0; color: var(--sage); font: var(--weight-text) var(--text-sm) / 1.4 var(--font-text); }
</style>
