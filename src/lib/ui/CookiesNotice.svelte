<!-- The cookies notice (components.md section 6; getting-in.md; owner card 2026-12-11 22:55 UTC): sign-in cookies
     always stay and need no yes; two switches are up to you, then Save. "What always stays" turns the notice to the
     list of what stays, with a way back to the choices. Settings and the Cookies page offer the same two switches. -->
<script lang="ts">
  import { tick } from "svelte";
  import LanguageButton from "./LanguageButton.svelte";
  import Button from "./Button.svelte";
  import IconButton from "./IconButton.svelte";
  import Switch from "./Switch.svelte";
  import { getWords } from "./words.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  let {
    breaks = $bindable(false),
    likes = $bindable(false),
    view = $bindable("choices"),
    now = "rest",
    onlanguage,
    onsave,
    onwhole,
  }: {
    breaks?: boolean;
    likes?: boolean;
    view?: "choices" | "keep";
    now?: "rest" | "saving" | "failed";
    onlanguage?: () => void;
    onsave?: (choices: { breaks: boolean; likes: boolean }) => void;
    onwhole?: () => void;
  } = $props();
  const c = words.cookies;
  let notice: HTMLElement;
  export async function turn(next: "choices" | "keep") {
    view = next;
    await tick();
    giveFocus(notice?.querySelector<HTMLElement>("[data-pad-first]"));
  }
</script>

<section bind:this={notice} class="notice rk-solid" aria-labelledby="rk-cookies-title" data-state={view === "keep" || now === "rest" ? view : now}>
  {#if view === "choices"}
    <header><h2 id="rk-cookies-title">{c.title}</h2><LanguageButton current onclick={onlanguage} /></header>
    <p>{c.line}</p>
    <div class="switches">
      <Switch bind:checked={breaks} title={c.breaks.title} line={c.breaks.line} />
      <Switch bind:checked={likes} title={c.likes.title} line={c.likes.line} />
    </div>
    <p class="note">{c.note}</p>
    <Button wide state={now === "saving" ? "busy" : now} busyWord={words.common.saving} onclick={() => onsave?.({ breaks, likes })} data-pad-first="">{c.save}</Button>
    <Button variant="link" onclick={() => turn("keep")}>{c.keep}</Button>
  {:else}
    <header><IconButton icon="back" label={words.common.back} onclick={() => turn("choices")} /><h2 id="rk-cookies-title">{c.keep}</h2></header>
    <dl>
      {#each c.keeps as keep (keep.title)}<div><dt>{keep.title}</dt><dd>{keep.line}</dd></div>{/each}
    </dl>
    <p class="note">{c.keepNote}</p>
    <Button wide onclick={() => turn("choices")} data-pad-first="">{c.back}</Button>
    <Button variant="link" onclick={onwhole}>{c.whole}</Button>
  {/if}
</section>

<style>
  .notice { display: grid; max-height: calc(100dvh - var(--space-5) - 2 * var(--window-top)); overflow: auto; scroll-padding-block: var(--space-2); gap: var(--space-3); width: min(100%, var(--card-width-upright)); padding: var(--space-6); border-radius: var(--radius-card); background: var(--felt); color: var(--chalk); box-shadow: var(--card-shadow); }
  header h2 { flex: 1; }
  header { display: flex; align-items: center; gap: var(--space-2); }
  h2 { margin: 0; font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display); }
  p { margin: 0; font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text); }
  .switches { display: grid; gap: var(--space-2); }
  .note { color: var(--sage); font-size: var(--text-sm); }
  .switches :global([role="switch"]) { background: var(--felt-raised); border-radius: var(--radius-field); padding-inline: var(--space-3); }
  dl { display: grid; gap: var(--space-3); margin: 0; }
  dl div { border-top: var(--line) solid var(--wash); padding-top: var(--space-2); }
  dt { font: var(--weight-strong) var(--text-md) / 1.3 var(--font-text); }
  dd { margin: 0; color: var(--sage); font: var(--weight-text) var(--text-sm) / 1.4 var(--font-text); }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .notice { padding: var(--space-4); gap: var(--space-2); }
    h2 { font-size: var(--title-sm); }
  }
  @media (max-height: 35rem) and (orientation: portrait) {
    dl { gap: var(--space-1); }
    dl div { padding-top: var(--space-1); }
    dt, dd { line-height: var(--line-tight); }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .notice { width: min(100%, var(--card-width-sideways)); padding: var(--space-3) var(--space-5); grid-template-columns: 1fr 1fr; gap: var(--space-2); }
    header, p, dl, .switches { grid-column: 1 / -1; }
    .switches, dl { grid-template-columns: 1fr 1fr; gap: var(--space-2); }
    h2 { font-size: var(--title-sm); }
    p, dt, dd, .switches :global(.words) { font-size: var(--text-sm); }
  }
</style>
